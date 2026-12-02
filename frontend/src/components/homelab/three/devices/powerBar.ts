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
/* Infitronic INSV1001 power strip, slot 15: black aluminium extruded  */
/* 1U profile, front face carries the illuminated two-pole rocker and  */
/* INFITRONIC branding; all 8 Schuko sockets and the cable feed are on */
/* the REAR face                                                       */
/* ------------------------------------------------------------------ */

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

	// extrusion ridge lines running along the front face top and bottom
	for (const side of [-1, 1]) {
		const ridge = box(bodyW, 0.0015, 0.0008, plastic('#0d0e10', 0.4))
		ridge.position.set(0, side * (bodyH / 2 - 0.004), 0.0045)
		group.add(ridge)
	}

	// two-pole illuminated rocker switch centred on the front: black
	// rocker in a black bezel frame with a soft green glow when powered
	const rockerFrame = box(0.03, 0.022, 0.004, plastic('#0a0a0c', 0.5))
	rockerFrame.position.set(0, 0, 0.0055)
	group.add(rockerFrame)
	const rocker = box(0.022, 0.015, 0.004, plastic('#17181b', 0.45))
	rocker.rotation.x = -0.12
	rocker.position.set(0, 0, 0.0075)
	group.add(rocker)
	const glow = box(0.014, 0.0045, 0.001, ledMaterial('#58d97e'))
	glow.rotation.x = -0.12
	glow.position.set(0, -0.0035, 0.0096)
	group.add(glow)

	// INFITRONIC branding printed white left of the switch
	const brand = label('INFITRONIC', 0.06, 0.009, {
		fg: '#e9ebee',
		font: 'bold 30px Arial',
		width: 256,
		height: 40,
	})
	brand.position.set(-0.09, 0, 0.0052)
	group.add(brand)
	const model = label('INSV1001 · 3680W 16A', 0.045, 0.005, {
		fg: '#6c6f76',
		font: '20px Arial',
		width: 320,
		height: 36,
	})
	model.position.set(0.09, 0, 0.0052)
	group.add(model)

	// front panel screws near the ends
	for (const side of [-1, 1]) {
		const screw = new Mesh(
			new CylinderGeometry(0.0028, 0.0028, 0.0015, 12),
			steel('#8d939c', 0.35)
		)
		screw.rotation.x = Math.PI / 2
		screw.position.set(side * (bodyW / 2 - 0.012), 0, 0.0045)
		group.add(screw)
	}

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

	// black steel mounting brackets bolted to both ends
	for (const side of [-1, 1]) {
		const ear = box(0.018, bodyH, 0.002, paintedSteel('#141518', 0.5))
		ear.position.set(side * (OPENING_W / 2 + 0.004), 0, 0.003)
		group.add(ear)
		const arm = box(0.002, bodyH, 0.03, paintedSteel('#141518', 0.5))
		arm.position.set(side * (bodyW / 2 + 0.001), 0, -0.013)
		group.add(arm)
	}

	group.position.set(0, slotY(15) + U / 2, 0.012)
	tag(group, 'power-bar')
	shadows(group)
	return group
}
