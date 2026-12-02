import {
	BoxGeometry,
	CylinderGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	TorusGeometry,
} from 'three'
import {
	brushedTexture,
	led as ledMaterial,
	paintedSteel,
	plastic,
	steel,
} from '../materials'
import { OPENING_W, slotY, U } from '../rack'
import { tag, shadows, box, label } from './shared'

/* ------------------------------------------------------------------ */
/* Infitronic INSV1001 power strip, slot 15, modelled from the product */
/* photo: black aluminium 1U bar with light-blue trim strips along the */
/* top and bottom front edges, the white INFITRONIC infinity logo on   */
/* the left, a long white spec sticker across the middle and a BLUE    */
/* illuminated rocker switch (vertical, I/O) near the right end. All 8 */
/* Schuko sockets and the cable feed are on the REAR face.             */
/* ------------------------------------------------------------------ */

const TRIM_BLUE = '#4fb8e8'

export function buildPowerBar(): Group {
	const group = new Group()
	const bodyW = OPENING_W - 0.012
	const bodyH = U - 0.006
	const bodyD = 0.0445
	const alu = brushedTexture('#1e1f22', '#111214')
	alu.repeat.set(3, 1)
	const body = new Mesh(
		new BoxGeometry(bodyW, bodyH, bodyD),
		new MeshStandardMaterial({ map: alu, metalness: 0.55, roughness: 0.45 })
	)
	body.position.set(0, 0, -bodyD / 2 + 0.004)
	group.add(body)

	// light-blue trim strips running along the front face top and bottom
	// edges, as on the real unit
	const trimMat = plastic(TRIM_BLUE, 0.45)
	for (const side of [-1, 1]) {
		const trim = box(bodyW, 0.0022, 0.001, trimMat)
		trim.position.set(0, side * (bodyH / 2 - 0.0028), 0.0045)
		group.add(trim)
	}

	// INFITRONIC logo on the left: white ring with the infinity mark and
	// the brand name printed underneath
	const logoRing = new Mesh(
		new TorusGeometry(0.0062, 0.0008, 8, 32),
		plastic('#f2f3f5', 0.35)
	)
	logoRing.position.set(-bodyW / 2 + 0.034, 0.0045, 0.0048)
	group.add(logoRing)
	const logoInfinity = label('∞', 0.009, 0.0075, {
		fg: '#f2f3f5',
		font: 'bold 44px Arial',
		width: 64,
		height: 56,
	})
	logoInfinity.position.set(-bodyW / 2 + 0.034, 0.0045, 0.005)
	group.add(logoInfinity)
	const brand = label('INFITRONIC', 0.034, 0.005, {
		fg: '#f2f3f5',
		font: 'bold 26px Arial',
		width: 224,
		height: 36,
	})
	brand.position.set(-bodyW / 2 + 0.034, -0.0075, 0.005)
	group.add(brand)

	// long white spec sticker across the middle of the face
	const sticker = label(
		'INSV1001  19" 1U RACK POWER DISTRIBUTION UNIT',
		0.2,
		0.0165,
		{
			bg: '#eef0f2',
			fg: '#1a1b1e',
			font: 'bold 26px Arial',
			width: 1024,
			height: 56,
		}
	)
	sticker.position.set(-0.025, 0.0015, 0.005)
	group.add(sticker)
	const stickerSmall = label(
		'230V~ 50/60Hz · 16A MAX 3680W · 8 SOCKETS REAR · DESIGNED IN GERMANY',
		0.19,
		0.004,
		{
			fg: '#3a3c40',
			font: '18px Arial',
			width: 1024,
			height: 28,
		}
	)
	stickerSmall.position.set(-0.025, -0.0065, 0.0056)
	group.add(stickerSmall)

	// BLUE illuminated two-pole rocker near the right end, mounted
	// vertically (I on top, O below) in a black bezel with blue trim
	const switchX = bodyW / 2 - 0.055
	const blueFrame = box(0.021, 0.0305, 0.0035, plastic(TRIM_BLUE, 0.45))
	blueFrame.position.set(switchX, 0, 0.005)
	group.add(blueFrame)
	const bezel = box(0.017, 0.0265, 0.004, plastic('#0a0a0c', 0.5))
	bezel.position.set(switchX, 0, 0.0056)
	group.add(bezel)
	const rocker = box(0.012, 0.021, 0.004, ledMaterial('#2f7fd4'))
	rocker.rotation.x = -0.1
	rocker.position.set(switchX, 0, 0.0074)
	group.add(rocker)
	const markOn = label('|', 0.004, 0.005, {
		fg: '#eef2f6',
		font: 'bold 30px Arial',
		width: 32,
		height: 40,
	})
	markOn.rotation.x = -0.1
	markOn.position.set(switchX, 0.0055, 0.0096)
	group.add(markOn)
	const markOff = label('O', 0.005, 0.005, {
		fg: '#eef2f6',
		font: 'bold 26px Arial',
		width: 36,
		height: 40,
	})
	markOff.rotation.x = -0.1
	markOff.position.set(switchX, -0.0055, 0.0098)
	group.add(markOff)

	// 8 recessed Schuko sockets across the REAR face
	const cupMat = plastic('#0b0b0d', 0.55)
	const rimMat = plastic('#141417', 0.5)
	const rearZ = -bodyD + 0.004
	for (let i = 0; i < 8; i++) {
		const x = -bodyW / 2 + 0.0425 + i * 0.051
		const rim = new Mesh(
			new CylinderGeometry(0.0175, 0.0175, 0.004, 24),
			rimMat
		)
		rim.rotation.x = Math.PI / 2
		rim.position.set(x, 0, rearZ - 0.0015)
		group.add(rim)
		const cup = new Mesh(new CylinderGeometry(0.0135, 0.014, 0.009, 24), cupMat)
		cup.rotation.x = Math.PI / 2
		cup.position.set(x, 0, rearZ + 0.0015)
		group.add(cup)
		for (const side of [-1, 1]) {
			// live/neutral pin holes
			const pin = new Mesh(
				new CylinderGeometry(0.0018, 0.0018, 0.004, 8),
				plastic('#050506', 0.4)
			)
			pin.rotation.x = Math.PI / 2
			pin.position.set(x + side * 0.0095, 0, rearZ - 0.001)
			group.add(pin)
			// earthing clips top and bottom of the cup
			const clip = box(0.0045, 0.0012, 0.003, steel('#9aa0a8', 0.35))
			clip.position.set(x, side * 0.0105, rearZ - 0.0015)
			group.add(clip)
		}
	}

	// cable feed at the rear right: strain-relief gland and 2 m lead
	const gland = new Mesh(
		new CylinderGeometry(0.006, 0.0075, 0.012, 16),
		plastic('#0a0a0c', 0.5)
	)
	gland.rotation.x = Math.PI / 2
	gland.position.set(bodyW / 2 - 0.018, 0, rearZ - 0.006)
	group.add(gland)
	const lead = new Mesh(
		new CylinderGeometry(0.0042, 0.0042, 0.05, 12),
		plastic('#121214', 0.45)
	)
	lead.rotation.x = Math.PI / 2 + 0.35
	lead.position.set(bodyW / 2 - 0.018, -0.009, rearZ - 0.034)
	group.add(lead)
	const leadBend = new Mesh(
		new TorusGeometry(0.012, 0.0042, 8, 12, Math.PI / 2),
		plastic('#121214', 0.45)
	)
	leadBend.rotation.y = Math.PI / 2
	leadBend.position.set(bodyW / 2 - 0.018, -0.021, rearZ - 0.052)
	group.add(leadBend)

	// black steel mounting brackets bolted to both ends, each with three
	// oval mounting slots as on the real unit
	for (const side of [-1, 1]) {
		const ear = box(0.018, bodyH, 0.002, paintedSteel('#141518', 0.5))
		ear.position.set(side * (OPENING_W / 2 + 0.004), 0, 0.003)
		group.add(ear)
		for (let i = -1; i <= 1; i++) {
			const slot = box(0.009, 0.0045, 0.0008, plastic('#030304', 0.3))
			slot.position.set(side * (OPENING_W / 2 + 0.004), i * 0.0115, 0.0042)
			group.add(slot)
		}
		const arm = box(0.002, bodyH, 0.03, paintedSteel('#141518', 0.5))
		arm.position.set(side * (bodyW / 2 + 0.001), 0, -0.013)
		group.add(arm)
	}

	group.position.set(0, slotY(15) + U / 2, 0.012)
	tag(group, 'power-bar')
	shadows(group)
	return group
}
