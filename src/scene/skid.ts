import * as T from 'three'

const steel = (color: string, metalness = 0.62, roughness = 0.41) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })

export function buildSkid(scene: T.Scene) {
  const m = {
    base: steel('#354655'), frame: steel('#566e80'), trim: steel('#8da3ac'),
    dark: steel('#16252e'), rubber: steel('#161e27', 0.1, 0.8),
    motor: steel('#286a70'), fin: steel('#428e8c'), teal: steel('#47b6a6'),
    pump: steel('#405a74'), flange: steel('#6e8b9d'), brass: steel('#d4a363', 0.45),
    paint: steel('#e3ae62', 0.2), floor: steel('#15202c', 0.18, 0.84),
  }
  const meshes: T.Mesh[] = []
  const create = (geometry: T.BufferGeometry, material: T.Material, parent: T.Object3D,
    x: number, y: number, z: number, wireframe = true) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = wireframe
    mesh.receiveShadow = true
    parent.add(mesh)
    if (wireframe) meshes.push(mesh)
    return mesh
  }
  const box = (parent: T.Object3D, w: number, h: number, d: number,
    x: number, y: number, z: number, material: T.Material, wireframe = true) =>
    create(new T.BoxGeometry(w, h, d), material, parent, x, y, z, wireframe)

  const cylinder = (parent: T.Object3D, radius: number, length: number,
    x: number, y: number, z: number, material: T.Material, axis: 'x' | 'y' | 'z' = 'x', sides = 48) => {
    const mesh = create(new T.CylinderGeometry(radius, radius, length, sides), material, parent, x, y, z)
    if (axis === 'x') mesh.rotation.z = -Math.PI / 2
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    return mesh
  }

  const ring = (parent: T.Object3D, radius: number, tube: number,
    x: number, y: number, z: number, material: T.Material, axis: 'x' | 'y' | 'z' = 'x') => {
    const mesh = create(new T.TorusGeometry(radius, tube, 10, 60), material, parent, x, y, z)
    if (axis === 'x') mesh.rotation.y = Math.PI / 2
    if (axis === 'y') mesh.rotation.x = Math.PI / 2
    return mesh
  }

  const floor = create(new T.PlaneGeometry(180, 180), m.floor, scene, 0, -0.025, 0, false)
  floor.rotation.x = -Math.PI / 2
  for (const [size, divisions, opacity] of [[40, 80, 0.22], [40, 20, 0.26]]) {
    const grid = new T.GridHelper(size, divisions, '#58848c', '#3a576b')
    grid.material.transparent = true
    grid.material.opacity = opacity
    grid.material.depthWrite = false
    grid.position.y = opacity / 100
    scene.add(grid)
  }
  const line = new T.MeshBasicMaterial({ color: '#5e787e' })
  const ticks = new T.MeshBasicMaterial({ color: '#97784f' })
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(scene, 0.84, 0.008, 0.037, end * 3.65, 0.008, side * 1.62, line, false)
      box(scene, 0.037, 0.008, 0.48, end * 4.07, 0.008, side * 1.38, line, false)
    }
    for (let index = 0; index < 7; index++) {
      const mark = box(scene, 0.06, 0.008, 0.18, 2.85 + index * 0.14, 0.009, side * 1.8, ticks, false)
      mark.rotation.y = -0.6
    }
  }

  const skid = new T.Group()
  scene.add(skid)
  box(skid, 7.35, 0.17, 2.52, 0, 0.19, 0, m.base)
  box(skid, 7.22, 0.058, 2.39, 0, 0.304, 0, m.frame)
  for (const side of [-1, 1]) {
    box(skid, 6.85, 0.122, 0.15, 0, 0.086, side * 1.03, m.dark)
    box(skid, 6.88, 0.078, 0.21, 0, 0.37, side * 0.77, m.dark)
    box(skid, 6.9, 0.027, 0.022, 0, 0.245, side * 1.272, m.trim)
    for (const end of [-1, 1]) {
      const x = end * 3.43
      const z = side * 1.04
      cylinder(skid, 0.122, 0.025, x, 0.344, z, m.dark, 'y')
      cylinder(skid, 0.079, 0.07, x, 0.39, z, m.brass, 'y', 6)
    }
    for (const x of [-2.85, -1.45, 1.56, 2.77]) {
      box(skid, 0.27, 0.16, 0.25, x, 0.464, side * 0.67, m.frame)
      cylinder(skid, 0.052, 0.04, x, 0.564, side * 0.7, m.trim, 'y', 6)
    }
  }

  const axis = 1.11
  const motorX = -2.17
  cylinder(skid, 0.535, 1.79, motorX, axis, 0, m.motor)
  for (let index = 0; index < 17; index++) {
    const angle = index * Math.PI * 2 / 17
    const fin = box(skid, 1.55, 0.13, 0.047, motorX,
      axis + 0.543 * Math.cos(angle), 0.543 * Math.sin(angle), m.fin)
    fin.rotation.x = angle
  }
  for (const x of [-3.02, -1.31]) {
    cylinder(skid, 0.598, 0.155, x, axis, 0, m.motor)
    ring(skid, 0.55, 0.022, x + 0.084, axis, 0, m.teal)
    for (let index = 0; index < 8; index++) {
      const angle = index * Math.PI / 4
      cylinder(skid, 0.039, 0.182, x, axis + 0.528 * Math.cos(angle),
        0.528 * Math.sin(angle), m.trim, 'x', 6)
    }
  }
  cylinder(skid, 0.437, 0.11, -3.15, axis, 0, m.dark)
  for (const radius of [0.18, 0.26, 0.34, 0.41]) ring(skid, radius, 0.015, -3.21, axis, 0, m.trim)
  box(skid, 0.64, 0.24, 0.44, -2.4, 1.76, 0.08, m.motor)
  box(skid, 0.67, 0.052, 0.48, -2.4, 1.904, 0.08, m.fin)
  for (const offset of [-0.26, 0.26]) {
    for (const side of [-1, 1]) cylinder(skid, 0.035, 0.029, -2.4 + offset, 1.94,
      0.08 + side * 0.177, m.trim, 'y', 6)
  }
  box(skid, 0.42, 0.16, 0.017, -2.23, 1.27, 0.635, m.dark)
  for (let index = 0; index < 4; index++) {
    box(skid, 0.23 - index * 0.034, 0.007, 0.01, -2.25, 1.31 - index * 0.023, 0.649, m.trim)
  }

  const shaft = new T.Group()
  shaft.position.y = axis
  skid.add(shaft)
  cylinder(shaft, 0.116, 3.32, 0.26, 0, 0, m.trim)
  const coupling = m.flange.clone()
  for (const x of [-1.06, -0.76]) {
    cylinder(shaft, 0.275, 0.18, x, 0, 0, coupling)
    for (let index = 0; index < 6; index++) {
      const angle = index * Math.PI / 3
      cylinder(shaft, 0.034, 0.206, x, 0.223 * Math.cos(angle), 0.223 * Math.sin(angle), m.brass, 'x', 6)
    }
  }
  cylinder(shaft, 0.251, 0.14, -0.91, 0, 0, m.rubber)
  for (let index = 0; index < 12; index++) {
    const angle = index * Math.PI / 6
    const slot = box(shaft, 0.11, 0.025, 0.11, -0.91, 0.247 * Math.cos(angle),
      0.247 * Math.sin(angle), index % 3 === 0 ? m.brass : m.dark)
    slot.rotation.x = angle
  }
  for (const x of [0.59, 0.73]) {
    cylinder(shaft, 0.248, 0.055, x, 0, 0, m.dark)
    ring(shaft, 0.24, 0.021, x, 0, 0, m.teal)
  }
  for (let index = 0; index < 5; index++) {
    const angle = index * Math.PI * 2 / 5
    const blade = box(shaft, 0.12, 0.21, 0.062, 0.66, 0.15 * Math.cos(angle),
      0.15 * Math.sin(angle), m.brass)
    blade.rotation.x = angle + 0.22
  }

  const bearings: T.Group[] = []
  const beacons: T.MeshStandardMaterial[] = []
  const halos: T.PointLight[] = []
  for (const x of [-0.26, 1.07]) {
    const bearing = new T.Group()
    bearing.position.x = x
    skid.add(bearing)
    bearings.push(bearing)
    box(bearing, 0.44, 0.12, 1.29, 0, 0.49, 0, m.pump)
    box(bearing, 0.32, 0.42, 0.59, 0, 0.743, 0, m.pump)
    cylinder(bearing, 0.34, 0.34, 0, axis, 0, m.pump)
    for (const face of [-0.2, 0.2]) {
      cylinder(bearing, 0.249, 0.07, face, axis, 0, m.flange)
      ring(bearing, 0.173, 0.023, face * 1.2, axis, 0, m.dark)
      for (const side of [-1, 1]) {
        cylinder(bearing, 0.046, 0.055, face, 0.578, side * 0.53, m.trim, 'y', 6)
      }
    }
    box(bearing, 0.19, 0.16, 0.23, 0, 1.22, 0.34, m.dark)
    cylinder(bearing, 0.09, 0.06, 0, 1.335, 0.36, m.trim, 'y', 12)
    const beacon = new T.MeshStandardMaterial({ color: '#5ce4b0', emissive: '#5ce4b0', emissiveIntensity: 1.5 })
    beacons.push(beacon)
    create(new T.SphereGeometry(0.067, 24, 12), beacon, bearing, 0, 1.39, 0.36)
    const halo = new T.PointLight('#5ce4b0', 1.1, 0.72, 2)
    halo.position.set(0, 1.43, 0.4)
    bearing.add(halo)
    halos.push(halo)
  }

  const pumpX = 2.18
  cylinder(skid, 0.57, 0.66, pumpX, axis, 0, m.pump)
  const volute = new T.Shape()
  for (let index = 0; index <= 70; index++) {
    const fraction = index / 70
    const angle = 0.12 + fraction * Math.PI * 2
    const radius = 0.476 + 0.26 * fraction
    const z = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (index === 0) volute.moveTo(z, y)
    else volute.lineTo(z, y)
  }
  volute.lineTo(0.69, 0.59)
  volute.lineTo(0.33, 0.59)
  volute.closePath()
  const casing = create(new T.ExtrudeGeometry(volute, {
    depth: 0.38, bevelThickness: 0.065, bevelSize: 0.063, bevelSegments: 4,
  }), m.pump, skid, pumpX - 0.18, axis, 0)
  casing.rotation.y = Math.PI / 2
  for (const x of [1.88, 2.53]) {
    ring(skid, 0.51, 0.05, x, axis, 0, m.flange)
    for (let index = 0; index < 10; index++) {
      const angle = index * Math.PI * 2 / 10
      cylinder(skid, 0.04, 0.095, x, axis + 0.507 * Math.cos(angle), 0.507 * Math.sin(angle), m.trim, 'x', 6)
    }
  }

  cylinder(skid, 0.31, 0.62, 2.78, axis, 0, m.pump)
  cylinder(skid, 0.425, 0.12, 3.12, axis, 0, m.flange)
  cylinder(skid, 0.272, 0.057, 3.17, axis, 0, m.dark)
  ring(skid, 0.254, 0.037, 3.212, axis, 0, m.trim)
  cylinder(skid, 0.221, 0.016, 3.195, axis, 0, m.rubber)
  cylinder(skid, 0.235, 0.69, pumpX, 1.91, -0.45, m.pump, 'y')
  cylinder(skid, 0.345, 0.13, pumpX, 2.28, -0.45, m.flange, 'y')
  cylinder(skid, 0.208, 0.034, pumpX, 2.347, -0.45, m.rubber, 'y')
  ring(skid, 0.205, 0.029, pumpX, 2.359, -0.45, m.trim, 'y')
  ring(skid, 0.233, 0.022, pumpX, 1.97, -0.45, m.teal, 'y')
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4
    cylinder(skid, 0.04, 0.16, 3.122, axis + 0.353 * Math.cos(angle),
      0.353 * Math.sin(angle), m.brass, 'x', 6)
    cylinder(skid, 0.035, 0.17, pumpX + 0.283 * Math.cos(angle), 2.28,
      -0.45 + 0.283 * Math.sin(angle), m.brass, 'y', 6)
  }
  box(skid, 0.39, 0.033, 0.23, 2.52, 0.422, 0.77, m.paint)

  return {
    shaft, coupling, bearings, beacons, halos,
    setWireframe(enabled: boolean) {
      for (const mesh of meshes) {
        const material = mesh.material
        if (material instanceof T.MeshStandardMaterial) material.wireframe = enabled
      }
    },
  }
}
