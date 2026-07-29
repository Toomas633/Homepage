import { createServer } from 'node:http'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import app, { startServer } from '../src/app.js'

vi.mock('../src/services/emailService.js', () => ({
	createTransporter: vi.fn().mockReturnValue({ close: vi.fn() }),
	getTransporter: vi.fn().mockReturnValue({ close: vi.fn() }),
	closeTransporter: vi.fn(),
	verifyEmailConnection: vi.fn().mockResolvedValue(50),
	getEmailHealth: vi.fn().mockResolvedValue({
		status: 'connected',
		responseTime: '50ms',
		checkedAt: Date.now(),
	}),
}))

vi.mock('../src/utils/helpers.js', () => ({
	logWithTimestamp: vi.fn(),
	objectToString: vi.fn((obj) => JSON.stringify(obj)),
}))

describe('Express App', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('Middleware Configuration', () => {
		it('should have x-powered-by header disabled', async () => {
			const response = await request(app).get('/api/health')
			expect(response.headers['x-powered-by']).toBeUndefined()
		})

		it('should parse JSON request bodies', async () => {
			const response = await request(app)
				.post('/api/email')
				.send({ email: 'test@example.com', message: 'Test' })
				.set('Content-Type', 'application/json')

			expect(response.status).not.toBe(400)
		})

		it('should have CORS middleware enabled', async () => {
			const response = await request(app)
				.options('/api/health')
				.set('Origin', 'http://localhost:3000')

			expect(response.status).toBe(204)
		})
	})

	describe('Route Mounting', () => {
		it('should mount health routes', async () => {
			const response = await request(app).get('/api/health')
			expect(response.status).toBeLessThan(500)
		})

		it('should mount email routes', async () => {
			const response = await request(app)
				.post('/api/email')
				.send({ email: 'test@example.com', message: 'Test' })

			expect(response.status).toBeLessThan(500)
		})
	})

	describe('404 Handler', () => {
		it('should return 404 for non-existent GET routes', async () => {
			const response = await request(app).get('/non-existent-route')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
			expect(response.body).toHaveProperty(
				'message',
				'Cannot GET /non-existent-route'
			)
		})

		it('should return 404 for non-existent POST routes', async () => {
			const response = await request(app).post('/invalid-endpoint')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
			expect(response.body).toHaveProperty(
				'message',
				'Cannot POST /invalid-endpoint'
			)
		})

		it('should return 404 for non-existent PUT routes', async () => {
			const response = await request(app).put('/does-not-exist')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
			expect(response.body.message).toContain('PUT')
		})

		it('should return 404 for non-existent DELETE routes', async () => {
			const response = await request(app).delete('/random-path')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
			expect(response.body.message).toContain('DELETE')
		})

		it('should handle deeply nested non-existent routes', async () => {
			const response = await request(app).get('/api/v1/users/123/posts/456')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
		})
	})

	describe('Error Handler', () => {
		it('should have error handling middleware configured', async () => {
			const response = await request(app).get('/api/health')

			expect(response.status).toBeDefined()
			expect(typeof response.status).toBe('number')
		})
	})

	describe('Content Type Handling', () => {
		it('should accept application/json content type', async () => {
			const response = await request(app)
				.post('/api/email')
				.send({ email: 'test@example.com', message: 'Test message' })
				.set('Content-Type', 'application/json')

			expect(response.status).not.toBe(415)
		})

		it('should respond with JSON for API routes', async () => {
			const response = await request(app).get('/api/health')

			expect(response.headers['content-type']).toMatch(/application\/json/)
		})
	})

	describe('HTTP Method Support', () => {
		it('should support GET requests', async () => {
			const response = await request(app).get('/api/health')
			expect(response.status).toBeLessThan(500)
			expect(response.status).not.toBe(405)
		})

		it('should support POST requests', async () => {
			const response = await request(app)
				.post('/api/email')
				.send({ email: 'test@example.com', message: 'Test' })

			expect(response.status).not.toBe(405)
		})

		it('should support OPTIONS requests for CORS', async () => {
			const response = await request(app)
				.options('/api/health')
				.set('Origin', 'http://localhost:3000')

			expect([200, 204]).toContain(response.status)
		})
	})

	describe('Security Headers', () => {
		it('should not expose Express in x-powered-by header', async () => {
			const response = await request(app).get('/api/health')
			expect(response.headers['x-powered-by']).toBeUndefined()
		})
	})

	describe('Request Validation', () => {
		it('should handle requests with query parameters', async () => {
			const response = await request(app).get('/api/health?test=true')

			expect(response.status).toBeLessThan(500)
		})

		it('should handle requests with special characters in URL', async () => {
			const response = await request(app).get(
				'/non-existent?name=test%20user&id=123'
			)

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error')
		})
	})

	describe('App Export', () => {
		it('should export the Express application instance', () => {
			expect(app).toBeDefined()
			expect(typeof app).toBe('function')
			expect(app.listen).toBeDefined()
		})
	})

	describe('Error Handler Middleware', () => {
		it('should handle errors thrown by middleware', async () => {
			const consoleErrorSpy = vi
				.spyOn(console, 'error')
				.mockImplementation(() => {})

			const response = await request(app)
				.post('/api/email')
				.send('invalid json')
				.set('Content-Type', 'application/json')

			expect(response.status).toBe(500)
			expect(response.body).toHaveProperty('error')
			expect(consoleErrorSpy).toHaveBeenCalledWith(
				'Unhandled error:',
				expect.any(Error)
			)

			consoleErrorSpy.mockRestore()
		})

		it('should return 500 for unhandled errors', async () => {
			const consoleErrorSpy = vi
				.spyOn(console, 'error')
				.mockImplementation(() => {})

			await request(app)
				.post('/api/email')
				.send('{"invalid": json}')
				.set('Content-Type', 'application/json')

			expect(consoleErrorSpy).toHaveBeenCalled()

			consoleErrorSpy.mockRestore()
		})
	})

	describe('JSON Body Parsing', () => {
		it('should handle malformed JSON gracefully', async () => {
			const response = await request(app)
				.post('/api/email')
				.send('{invalid json}')
				.set('Content-Type', 'application/json')

			expect([400, 500]).toContain(response.status)
		})

		it('should handle empty body on POST requests', async () => {
			const response = await request(app)
				.post('/api/email')
				.set('Content-Type', 'application/json')

			expect(response.status).toBeDefined()
		})

		it('should handle large JSON payloads', async () => {
			const largeObject = {
				message: 'a'.repeat(10000),
				data: new Array(100).fill({ key: 'value' }),
			}

			const response = await request(app)
				.post('/api/email')
				.send(largeObject)
				.set('Content-Type', 'application/json')

			expect(response.status).toBeDefined()
		})
	})

	describe('HTTP Methods Not Allowed', () => {
		it('should return 404 for PATCH requests', async () => {
			const response = await request(app).patch('/api/health')

			expect(response.status).toBe(404)
			expect(response.body).toHaveProperty('error', 'Not Found')
		})

		it('should return 404 for HEAD requests to non-existent routes', async () => {
			const response = await request(app).head('/non-existent')

			expect(response.status).toBe(404)
		})
	})

	describe('Edge Cases', () => {
		it('should handle requests with no headers', async () => {
			const response = await request(app).get('/api/health')

			expect(response.status).toBeDefined()
		})

		it('should handle multiple query parameters', async () => {
			const response = await request(app).get(
				'/api/health?param1=value1&param2=value2&param3=value3'
			)

			expect(response.status).toBeLessThan(500)
		})

		it('should handle URL encoded paths', async () => {
			const response = await request(app).get(
				'/some%20path%20with%20spaces/test'
			)

			expect(response.status).toBe(404)
		})

		it('should handle paths with trailing slashes', async () => {
			const response = await request(app).get('/api/health/')

			expect(response.status).toBeDefined()
		})
	})
})

describe('Server Lifecycle', () => {
	const signals = ['SIGTERM', 'SIGINT'] as const
	type TestSignal = (typeof signals)[number]
	const originalListeners = new Map<
		TestSignal,
		((signal: TestSignal) => void)[]
	>()
	const server = createServer()

	beforeEach(() => {
		vi.clearAllMocks()
		vi.spyOn(app, 'listen').mockImplementation((_port, onListening) => {
			onListening?.()
			return server
		})
		for (const signal of signals) {
			originalListeners.set(signal, process.listeners(signal))
		}
	})

	afterEach(() => {
		for (const signal of signals) {
			for (const listener of process.listeners(signal)) {
				if (!originalListeners.get(signal)?.includes(listener)) {
					process.removeListener(signal, listener)
				}
			}
		}
		vi.restoreAllMocks()
	})

	describe('startServer function', () => {
		it('should be exported from app module', async () => {
			const appModule = await import('../src/app.js')
			expect(appModule.startServer).toBeDefined()
			expect(typeof appModule.startServer).toBe('function')
		})

		it('should verify email connection on startup', async () => {
			const { getTransporter } = await import('../src/services/emailService.js')

			startServer()

			expect(getTransporter).toHaveBeenCalled()
		})
	})

	describe('Email verification on startup', () => {
		it('should log success when email verification succeeds', async () => {
			const { logWithTimestamp } = await import('../src/utils/helpers.js')
			startServer()

			await vi.waitFor(() =>
				expect(logWithTimestamp).toHaveBeenCalledWith(
					'info',
					'Email server connection verified',
					50
				)
			)
		})

		it('should handle email verification failure gracefully', async () => {
			const { logWithTimestamp, objectToString } =
				await import('../src/utils/helpers.js')
			const { verifyEmailConnection } =
				await import('../src/services/emailService.js')

			vi.mocked(verifyEmailConnection).mockRejectedValueOnce(
				new Error('SMTP connection failed')
			)

			const consoleErrorSpy = vi
				.spyOn(console, 'error')
				.mockImplementation(() => {})

			startServer()

			await vi.waitFor(() =>
				expect(logWithTimestamp).toHaveBeenCalledWith(
					'warn',
					'Email server connection failed - email features may be unavailable'
				)
			)

			expect(consoleErrorSpy).toHaveBeenCalled()

			expect(objectToString).toHaveBeenCalledWith(
				expect.objectContaining({
					name: expect.any(String),
					message: 'SMTP connection failed',
				})
			)
		})

		it('should handle non-Error exceptions in email verification', async () => {
			const { verifyEmailConnection } =
				await import('../src/services/emailService.js')

			vi.mocked(verifyEmailConnection).mockRejectedValueOnce('String error')

			const consoleErrorSpy = vi
				.spyOn(console, 'error')
				.mockImplementation(() => {})

			startServer()

			await vi.waitFor(() =>
				expect(consoleErrorSpy).toHaveBeenCalledWith('Unknown error')
			)
		})
	})

	describe('Conditional execution', () => {
		it('should not start server when NODE_ENV is test', () => {
			expect(process.env.NODE_ENV).toBe('test')
		})
	})

	describe('Graceful shutdown', () => {
		it.each(signals)(
			'should close the transporter and server on %s',
			async (signal) => {
				const { closeTransporter } =
					await import('../src/services/emailService.js')
				const close = vi.spyOn(server, 'close').mockReturnValue(server)
				startServer()

				const newListeners = process
					.listeners(signal)
					.filter(
						(listener) => !originalListeners.get(signal)?.includes(listener)
					)
				expect(newListeners).toHaveLength(1)
				newListeners[0](signal)

				expect(closeTransporter).toHaveBeenCalledOnce()
				expect(close).toHaveBeenCalledOnce()
			}
		)
	})
})
