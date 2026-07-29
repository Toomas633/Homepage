/// <reference types="node" />
import nodemailer from 'nodemailer'
import type { Transporter, SentMessageInfo } from 'nodemailer'
import type SMTPPool from 'nodemailer/lib/smtp-pool/index.js'
import { config } from '../config/env.js'

const CONNECTION_TIMEOUT_MS = 10000
const GREETING_TIMEOUT_MS = 10000
const SOCKET_TIMEOUT_MS = 20000
const VERIFY_TIMEOUT_MS = 15000

const withTimeout = async <T>(
	promise: Promise<T>,
	timeoutMs: number,
	message: string
): Promise<T> => {
	let timeoutId: NodeJS.Timeout | undefined
	const timeoutPromise = new Promise<never>((_resolve, reject) => {
		timeoutId = setTimeout(() => {
			reject(new Error(message))
		}, timeoutMs)
	})

	try {
		return await Promise.race([promise, timeoutPromise])
	} finally {
		if (timeoutId) {
			clearTimeout(timeoutId)
		}
	}
}

export const createTransporter = (): Transporter => {
	const options: SMTPPool.Options = {
		pool: true,
		maxConnections: 1,
		maxMessages: Infinity,
		host: config.email.host,
		port: config.email.port,
		requireTLS: config.email.requireTLS,
		connectionTimeout: CONNECTION_TIMEOUT_MS,
		greetingTimeout: GREETING_TIMEOUT_MS,
		socketTimeout: SOCKET_TIMEOUT_MS,
		auth: {
			user: config.email.user,
			pass: config.email.password,
		},
		tls: {
			servername: config.email.host,
			rejectUnauthorized: config.email.tlsRejectUnauthorized,
		},
	}
	return nodemailer.createTransport(options)
}

let sharedTransporter: Transporter | undefined

export const getTransporter = (): Transporter => {
	sharedTransporter ??= createTransporter()
	return sharedTransporter
}

export const closeTransporter = (): void => {
	if (sharedTransporter) {
		sharedTransporter.close()
		sharedTransporter = undefined
	}
}

const RETRY_DELAY_MS = 1500
const MAX_RETRIES = 2

const retrySmtp = async <T>(
	operation: () => Promise<T>,
	retriesRemaining: number
): Promise<T> => {
	try {
		return await operation()
	} catch (error) {
		if (retriesRemaining === 0) {
			throw error
		}
		await new Promise<void>((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
		return retrySmtp(operation, retriesRemaining - 1)
	}
}

export const verifyEmailConnection = async (
	transporter: Transporter,
	timeoutMs = VERIFY_TIMEOUT_MS,
	maxRetries = MAX_RETRIES
): Promise<number> => {
	if (!Number.isSafeInteger(maxRetries) || maxRetries < 0) {
		throw new RangeError('SMTP retry count must be a non-negative safe integer')
	}

	const start = Date.now()
	await retrySmtp(
		() =>
			withTimeout(transporter.verify(), timeoutMs, 'SMTP connection timeout'),
		maxRetries
	)
	return Date.now() - start
}

const HEALTH_CACHE_TTL_MS = 30000

export interface EmailHealthStatus {
	status: 'connected' | 'disconnected'
	responseTime?: string
	error?: string
	checkedAt: number
}

let cachedHealth: EmailHealthStatus | undefined
let pendingCheck: Promise<EmailHealthStatus> | undefined

const runEmailHealthCheck = async (): Promise<EmailHealthStatus> => {
	try {
		const duration = await verifyEmailConnection(
			getTransporter(),
			VERIFY_TIMEOUT_MS,
			0
		)
		cachedHealth = {
			status: 'connected',
			responseTime: `${duration}ms`,
			checkedAt: Date.now(),
		}
	} catch (error) {
		cachedHealth = {
			status: 'disconnected',
			error: error instanceof Error ? error.message : 'Unknown error',
			checkedAt: Date.now(),
		}
	}
	return cachedHealth
}

export const getEmailHealth = async (): Promise<EmailHealthStatus> => {
	if (
		cachedHealth &&
		Date.now() - cachedHealth.checkedAt < HEALTH_CACHE_TTL_MS
	) {
		return cachedHealth
	}
	pendingCheck ??= runEmailHealthCheck().finally(() => {
		pendingCheck = undefined
	})
	return pendingCheck
}

export const resetEmailHealthCache = (): void => {
	cachedHealth = undefined
	pendingCheck = undefined
	closeTransporter()
}

interface SendEmailParams {
	from: string
	message: string
	project: string
}

export const sendEmail = async ({
	from,
	message,
	project,
}: SendEmailParams): Promise<SentMessageInfo> => {
	const transporter = getTransporter()
	const mailOptions = {
		from: config.email.user,
		to: config.email.to,
		subject: project,
		text: message,
		replyTo: from,
	}

	return retrySmtp(() => transporter.sendMail(mailOptions), MAX_RETRIES)
}
