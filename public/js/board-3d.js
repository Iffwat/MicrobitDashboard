// A 3D micro:bit that turns the way the real one does. Loaded only when the browser can draw 3D;
// otherwise the page keeps its flat board.

import {
    BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
    ExtrudeGeometry, Group, HemisphereLight, Line, LineBasicMaterial, LineLoop, Mesh, MeshBasicMaterial,
    MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene, Shape, ShapeGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from '../vendor/three/three-0.188.0.min.js';
import { boardTurn } from './tilt.js';

const WIDE = 5.2;           // the real board is 52 mm by 42 mm
const HIGH = 4.2;
const THICK = 0.18;
const FACE = THICK / 2 + 0.031;
const SETTLE_MS = 130;      // readings come twice a second; the board glides between them
const HEART = '0101011111111110111000100';

const GOLD = 0xf0b93a;
const LED_ON = 0xff4a33;

export class Board3D {
    #renderer;
    #scene = new Scene();
    #camera = new PerspectiveCamera(32, 1, 0.1, 50);
    #board = new Group();
    #target = new Quaternion(...boardTurn(0, 0));
    #caps = {};
    #leds = [];
    #pressed = { A: false, B: false };
    #frame = null;
    #last = 0;
    #still = matchMedia('(prefers-reduced-motion: reduce)');

    // Throws when the browser cannot draw 3D.
    constructor(box, onLost) {
        this.#renderer = new WebGLRenderer({ antialias: true, alpha: true });
        this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.#renderer.domElement.addEventListener('webglcontextlost', onLost);
        box.append(this.#renderer.domElement);

        this.#camera.position.set(1.3, 7.4, 9.1);
        this.#camera.lookAt(0, -0.1, 0);
        this.#scene.add(new HemisphereLight(0xdfe8ff, 0x24387c, 2.1));
        const lamp = new DirectionalLight(0xffffff, 2.6);
        lamp.position.set(-4, 8, 5);
        this.#scene.add(lamp, levelRing(), this.#board);
        this.#build();
        this.#board.quaternion.copy(this.#target);

        new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            if (!width || !height) return;
            this.#renderer.setSize(width, height);
            this.#camera.aspect = width / height;
            this.#camera.zoom = Math.min(1, this.#camera.aspect / 1.25);     // a narrow box still shows the whole board
            this.#camera.updateProjectionMatrix();
            this.#renderer.render(this.#scene, this.#camera);
        }).observe(box);
    }

    turn(pitch, roll) {
        this.#target.set(...boardTurn(pitch, roll, this.#target.toArray()));
        this.#wake();
    }

    press(name, pressed) {
        if (this.#pressed[name] === pressed) return;
        this.#pressed[name] = pressed;
        this.#wake();
    }

    // The heart lights up while readings arrive.
    set live(on) {
        for (const led of this.#leds) led.material.color.set(on ? LED_ON : 0x6d3440);
        this.#wake();
    }

    // Draws only while something moves, so an idle page costs nothing.
    #wake() {
        if (this.#frame) return;
        this.#last = performance.now();
        this.#frame = requestAnimationFrame((now) => this.#draw(now));
    }

    #draw(now) {
        const share = this.#still.matches ? 1 : 1 - Math.exp(-(now - this.#last) / SETTLE_MS);
        this.#last = now;
        this.#board.quaternion.slerp(this.#target, share);
        let moving = this.#board.quaternion.angleTo(this.#target) > 0.002;
        if (!moving) this.#board.quaternion.copy(this.#target);
        for (const [name, { cap, ring }] of Object.entries(this.#caps)) {
            const goal = this.#pressed[name] ? 0.215 : 0.25;
            cap.position.z += (goal - cap.position.z) * Math.min(1, share * 2);
            if (Math.abs(goal - cap.position.z) > 0.002) moving = true;
            ring.visible = this.#pressed[name];
        }
        this.#renderer.render(this.#scene, this.#camera);
        this.#frame = moving ? requestAnimationFrame((next) => this.#draw(next)) : null;
    }

    #add(shape, colour, [x, y, z], { rough = 0.55, metal = 0, parent = this.#board } = {}) {
        const mesh = new Mesh(shape, new MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal }));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    #build() {
        const outline = roundedBox(WIDE, HIGH, 0.42);
        const body = new ExtrudeGeometry(outline, { depth: THICK, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
        this.#add(body, 0x3d63d6, [0, 0, -THICK / 2]);

        // Both faces are drawn on a canvas and laid on the body.
        for (const side of [1, -1]) {
            const face = new ShapeGeometry(outline, 10);
            const points = face.attributes.position;
            for (let i = 0; i < points.count; i++) face.attributes.uv.setXY(i, points.getX(i) / WIDE + 0.5, points.getY(i) / HIGH + 0.5);
            const mesh = new Mesh(face, new MeshStandardMaterial({ map: side > 0 ? frontPicture() : backPicture(), roughness: 0.5 }));
            mesh.position.z = side * FACE;
            if (side < 0) mesh.rotation.y = Math.PI;
            this.#board.add(mesh);
        }

        const led = new BoxGeometry(0.1, 0.17, 0.05);
        [...HEART].forEach((on, i) => {
            const mesh = new Mesh(led, new MeshBasicMaterial({ color: on === '1' ? 0x6d3440 : 0x33447c }));
            mesh.position.set((i % 5 - 2) * 0.38, (2 - Math.floor(i / 5)) * 0.38 + 0.2, FACE + 0.02);
            this.#board.add(mesh);
            if (on === '1') this.#leds.push(mesh);
        });

        for (const [name, x] of [['A', -1.95], ['B', 1.95]]) {
            this.#add(new BoxGeometry(0.62, 0.62, 0.18), 0xc9d2e6, [x, 0.2, FACE + 0.09], { rough: 0.35, metal: 0.3 });
            const cap = this.#add(new CylinderGeometry(0.2, 0.2, 0.2, 28).rotateX(Math.PI / 2), 0x141b33, [x, 0.2, 0.25]);
            const ring = new Mesh(new CylinderGeometry(0.5, 0.5, 0.02, 36).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: LED_ON }));
            ring.position.set(x, 0.2, FACE + 0.012);
            ring.visible = false;
            this.#board.add(ring);
            this.#caps[name] = { cap, ring };
        }

        // The back: processor, USB socket and battery socket.
        this.#add(new BoxGeometry(0.8, 0.8, 0.1), 0x141b33, [1.1, 0.5, -FACE - 0.05]);
        this.#add(new BoxGeometry(0.55, 0.4, 0.08), 0x141b33, [-1.2, 0.2, -FACE - 0.04]);
        this.#add(new BoxGeometry(0.8, 0.5, 0.26), 0xc9d2e6, [0, HIGH / 2 - 0.2, -FACE - 0.13], { rough: 0.3, metal: 0.4 });
        this.#add(new BoxGeometry(0.7, 0.55, 0.42), 0xf4f7ff, [-1.75, HIGH / 2 - 0.35, -FACE - 0.21]);
    }
}

function roundedBox(wide, high, corner) {
    const [x, y] = [wide / 2, high / 2];
    const shape = new Shape();
    shape.moveTo(-x + corner, -y);
    shape.lineTo(x - corner, -y).quadraticCurveTo(x, -y, x, -y + corner);
    shape.lineTo(x, y - corner).quadraticCurveTo(x, y, x - corner, y);
    shape.lineTo(-x + corner, y).quadraticCurveTo(-x, y, -x, y - corner);
    shape.lineTo(-x, -y + corner).quadraticCurveTo(-x, -y, -x + corner, -y);
    return shape;
}

// A disc that stays level, so the lean of the board is easy to see. The board is always drawn over it.
function levelRing() {
    const group = new Group();
    const disc = new Mesh(new CircleGeometry(3.9, 72), new MeshBasicMaterial({ color: 0x142b6b, side: DoubleSide, depthWrite: false }));
    disc.renderOrder = -1;
    const edge = new LineBasicMaterial({ color: 0x86a5f8 });
    const around = Array.from({ length: 96 }, (_, i) => new Vector3(3.9 * Math.cos(i * Math.PI / 48), 3.9 * Math.sin(i * Math.PI / 48), 0));
    group.add(disc, new LineLoop(new BufferGeometry().setFromPoints(around), edge));
    for (let i = 0; i < 4; i++) {
        const [x, y] = [Math.cos(i * Math.PI / 2), Math.sin(i * Math.PI / 2)];
        group.add(new Line(new BufferGeometry().setFromPoints([new Vector3(3.9 * x, 3.9 * y, 0), new Vector3(3.45 * x, 3.45 * y, 0)]), edge));
    }
    group.rotation.x = -Math.PI / 2;
    return group;
}

const PIXELS = 200;     // for each unit of the board

function picture(draw) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE * PIXELS;
    canvas.height = HIGH * PIXELS;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#0c1330';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.scale(PIXELS, PIXELS);
    pen.translate(WIDE / 2, HIGH / 2);
    pen.scale(1, -1);           // the same directions as the 3D board
    draw(pen);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function track(pen, points) {
    pen.beginPath();
    points.forEach(([x, y]) => pen.lineTo(x, y));
    pen.stroke();
}

function word(pen, text, x, y, size) {
    pen.save();
    pen.translate(x, y);
    pen.scale(1, -1);
    pen.font = `600 ${size}px Oxanium, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, 0, 0);
    pen.restore();
}

// The gold contacts on the bottom edge, with the five big ones.
function contacts(pen, names) {
    pen.fillStyle = '#f0b93a';
    for (let x = -2.45; x < 2.45; x += 0.14) pen.fillRect(x, -HIGH / 2, 0.08, 0.42);
    [-2.05, -1.03, 0, 1.03, 2.05].forEach((x, i) => {
        pen.fillStyle = '#f0b93a';
        pen.fillRect(x - 0.27, -HIGH / 2, 0.54, 0.5);
        pen.beginPath();
        pen.arc(x, -1.56, 0.27, 0, 7);
        pen.fill();
        pen.fillStyle = '#0b1b4d';
        pen.beginPath();
        pen.arc(x, -1.56, 0.15, 0, 7);
        pen.fill();
        pen.fillStyle = '#f4f7ff';
        if (names) word(pen, names[i], x, -1.12, 0.2);
    });
}

function frontPicture() {
    return picture((pen) => {
        pen.strokeStyle = '#25408f';
        pen.lineWidth = 0.035;
        for (const s of [-1, 1]) {
            for (let i = 0; i < 4; i++) track(pen, [[s * (0.95 + i * 0.12), 1.15 + i * 0.12], [s * (1.5 + i * 0.12), 1.15 + i * 0.12], [s * (2.05 + i * 0.08), 0.62 + i * 0.1]]);
            track(pen, [[s * 1.95, -0.15], [s * 1.95, -0.6], [s * 1.55, -1.0]]);
        }
        pen.fillStyle = '#f0b93a';      // the touch logo
        pen.beginPath();
        pen.roundRect(-0.42, 1.52, 0.84, 0.36, 0.18);
        pen.fill();
        pen.fillStyle = '#f4f7ff';
        word(pen, 'A', -1.95, 0.8, 0.34);
        word(pen, 'B', 1.95, 0.8, 0.34);
        contacts(pen, ['0', '1', '2', '3V', 'GND']);
    });
}

function backPicture() {
    return picture((pen) => {
        pen.strokeStyle = '#25408f';
        pen.lineWidth = 0.035;
        for (let i = 0; i < 7; i++) track(pen, [[-0.7, 0.8 - i * 0.12], [0.2, 0.8 - i * 0.12], [0.6, 0.5 - i * 0.1], [0.9, 0.5 - i * 0.1]]);
        contacts(pen);
    });
}
