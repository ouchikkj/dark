(() => {
  'use strict';

  const hz = 90;
  const gravity = 42;
  const tilt = .47;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const entranceGroup = 2;
  const range = (min, max) => min + Math.random() * (max - min);

  function rotate([x, y, z], [a, b, c, d]) {
    const tx = 2 * (b * z - c * y);
    const ty = 2 * (c * x - a * z);
    const tz = 2 * (a * y - b * x);
    return [x + d * tx + b * tz - c * ty, y + d * ty + c * tx - a * tz, z + d * tz + a * ty - b * tx];
  }

  function camera(vertex, rotation) {
    const [x, y, z] = rotate(vertex, rotation);
    return [x, y * cos - z * sin, y * sin + z * cos];
  }

  function faceNormals({ vertices, faces }) {
    return faces.map(([a, b, c]) => {
      const [x, y, z] = vertices[b].map((v, i) => v - vertices[a][i]);
      const [u, v, w] = vertices[c].map((n, i) => n - vertices[a][i]);
      const normal = [y * w - z * v, z * u - x * w, x * v - y * u];
      const length = Math.hypot(...normal);
      return normal.map(n => n / length);
    });
  }

  function createDiceThrow(actors, { width, height, speed = 'normal', maxRadius = 54, padding = 18 }) {
    if (!window.CANNON || !actors.length) return null;
    const C = window.CANNON;
    const world = new C.World();
    world.gravity.set(0, 0, -gravity);
    world.allowSleep = true;
    world.solver.iterations = 12;
    world.defaultContactMaterial.friction = .50;
    world.defaultContactMaterial.restitution = .42;
    const columns = Math.min(8, Math.max(Math.min(4, actors.length), Math.ceil(Math.sqrt(actors.length * width / height))));
    const rows = Math.ceil(actors.length / columns);
    const scale = Math.min(maxRadius, (width - padding * 2) / (columns * 2.65), (height - padding * 2) / (rows * 2.8));
    const halfX = (width / 2 - padding) / scale;
    const halfY = (height / 2 - padding) / (scale * cos);
    const X = new C.Vec3(1, 0, 0);
    const Y = new C.Vec3(0, 1, 0);

    function addWall(x, y, axis, angle, group = 1) {
      const body = new C.Body({ mass: 0, shape: new C.Plane(), collisionFilterGroup: group });
      body.position.set(x, y, 0);
      body.quaternion.setFromAxisAngle(axis, angle);
      world.addBody(body);
      return body;
    }

    const floor = addWall(0, 0, X, 0);
    addWall(-halfX, 0, Y, Math.PI / 2);
    addWall(halfX, 0, Y, -Math.PI / 2);
    addWall(0, -halfY, X, -Math.PI / 2);
    addWall(0, halfY, X, Math.PI / 2, entranceGroup);

    const frames = [];
    const hits = [];
    const drift = range(-.19, .19) * halfX;
    const converging = actors.length === 2 && Math.random() < .23;
    let tick = 0;
    const bodies = actors.map((actor, i) => {
      const { vertices, faces } = actor.geometry;
      const shape = new C.ConvexPolyhedron(vertices.map(v => new C.Vec3(...v)), faces.map(face => [...face]));
      // The front rail only starts colliding after the die has crossed it.
      const body = new C.Body({ mass: 1, shape, collisionFilterMask: 1 });
      const normals = faceNormals(actor.geometry);
      const row = Math.floor(i / columns);
      const rowCount = Math.min(columns, actors.length - row * columns);
      const lane = ((i % columns + .5) / rowCount * 2 - 1) * .78;
      const startX = lane * (halfX - 1) - drift + range(-.22, .22);
      const startZ = range(3.4, 4.4);
      const startY = (height / 2 + scale * 1.05) / (scale * cos) + startZ * (sin / cos);
      const landingX = (converging ? lane * .16 : lane) * (halfX - 1.25) + drift + range(-.32, .32);
      const landingY = range(-.16, .28) * halfY;
      const vz = range(1.1, 2.7);
      const flight = (vz + Math.sqrt(vz * vz + 2 * gravity * (startZ - .8))) / gravity;
      const vx = (landingX - startX) / flight;
      const vy = (landingY - startY) / flight;
      body.position.set(startX, startY, startZ);
      body.velocity.set(vx, vy, vz);
      body.quaternion.setFromEuler(actor.rx, actor.ry, actor.rz);
      const spinAxis = Math.atan2(vy, vx) + Math.PI / 2 + range(-.72, .72);
      const spin = range(28, 40);
      body.angularVelocity.set(spin * Math.cos(spinAxis), spin * Math.sin(spinAxis), range(-9, 9));
      const coin = normals.length === 26;
      body.angularDamping = coin ? .66 : .36;
      body.linearDamping = coin ? .28 : .17;
      body.sleepSpeedLimit = .27;
      body.sleepTimeLimit = .23;
      body.addEventListener('collide', event => {
        const strength = Math.abs(event.contact.getImpactVelocityAlongNormal());
        if (strength < 1.7) return;
        const onFloor = event.body === floor;
        if (strength <= (hits[tick]?.strength || 0) && !(onFloor && !hits[tick]?.onFloor)) return;
        hits[tick] = { x: body.position.x, y: body.position.y, strength, onFloor };
      });
      return { body, normals, coin, entered: false, active: false, launch: Math.round(row * 13 + range(0, 4)) };
    });

    function capture() {
      frames.push(bodies.map(({ body, active }) => active ? [
        body.position.x, body.position.y, body.position.z,
        body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w
      ] : null));
    }

    capture();
    for (tick = 1; tick <= hz * 6; tick++) {
      for (const entry of bodies) {
        const { body } = entry;
        if (tick === hz * 3) {
          body.angularDamping = Math.max(body.angularDamping, .86);
          body.linearDamping = Math.max(body.linearDamping, .66);
        }
        if (!entry.active && tick >= entry.launch) {
          world.addBody(body);
          entry.active = true;
        }
        if (entry.active && !entry.entered && body.position.y < halfY - 1.15) {
          body.collisionFilterMask = -1;
          entry.entered = true;
        }
      }
      world.step(1 / hz);
      for (const { body, coin, entered } of bodies) {
        if (!coin || !entered || body.position.z > 1.2 || body.angularVelocity.norm() > 2.4 || tick % 8) continue;
        const q = body.quaternion;
        const [x, y, z] = rotate([0, 0, 1], [q.x, q.y, q.z, q.w]);
        if (Math.abs(z) >= .8) continue;
        // An edge-balanced coin tips from its rim before a face is read.
        const tip = Math.sign(z || 1) * 3.8;
        body.wakeUp();
        body.angularVelocity.set(y * tip, -x * tip, 0);
      }
      capture();
      if (bodies.every(({ active, body }) => active && body.sleepState === C.Body.SLEEPING)) break;
    }

    // Complete a rare rim balance with a final tip onto the nearer flat side.
    const rest = frames.at(-1);
    const corrections = bodies.map(({ coin }, i) => {
      if (!coin) return null;
      const q = rest[i].slice(3);
      const normal = rotate([0, 0, 1], q);
      const sign = Math.sign(normal[2] || 1);
      const [x, y, z] = normal.map(value => value * sign);
      if (z >= .985) return null;
      const axis = new C.Vec3(y, -x, 0);
      axis.normalize();
      return { q: new C.Quaternion(...q), axis, angle: Math.acos(z) };
    });
    if (corrections.some(Boolean)) {
      for (let i = 1; i <= 18; i++) {
        const t = (i / 18) ** 2;
        frames.push(rest.map((pose, j) => {
          const correction = corrections[j];
          if (!correction) return pose;
          const turn = new C.Quaternion();
          turn.setFromAxisAngle(correction.axis, correction.angle * t);
          const q = turn.mult(correction.q);
          const rotation = [q.x, q.y, q.z, q.w];
          const z = -Math.min(...actors[j].geometry.vertices.map(vertex => rotate(vertex, rotation)[2]));
          return [pose[0], pose[1], z, ...rotation];
        }));
      }
    }

    const poses = frames.at(-1);
    // Drop only the repeated still frames after the last visible motion or impact.
    while (frames.length > 2 && !hits[frames.length - 2]) {
      const previous = frames[frames.length - 2];
      const still = previous.every((pose, i) => {
        if (!pose) return false;
        const end = poses[i];
        const distance = Math.hypot(pose[0] - end[0], pose[1] - end[1], pose[2] - end[2]);
        const dot = pose.slice(3).reduce((sum, value, j) => sum + value * end[j + 3], 0);
        return distance < .022 && Math.abs(dot) > .99996;
      });
      if (!still) break;
      frames.pop();
    }
    frames[frames.length - 1] = poses;
    for (const [i, actor] of actors.entries()) {
      const rotation = poses[i].slice(3);
      const normals = bodies[i].normals;
      const up = normals.map(normal => rotate(normal, rotation)[2]);
      const top = Math.max(...up);
      let face = up.indexOf(top);
      if (normals.length === 4) {
        // The tetrahedron points up at a vertex. Use the clearest of its three upward sides.
        const visible = up.map((value, j) => value >= top - .02 ? camera(normals[j], rotation)[2] : -Infinity);
        face = visible.indexOf(Math.max(...visible));
      }
      [actor.labels[face], actor.labels[actor.targetFace]] = [actor.labels[actor.targetFace], actor.labels[face]];
      actor.targetFace = face;
    }

    const projection = (x, y) => [width / 2 + x * scale, height / 2 + y * scale * cos];
    const pace = speed === 'fast' ? 1.55 : speed === 'cinematic' ? 1 : 1.22;
    const duration = (frames.length - 1) * 1000 / (hz * pace);
    function frameIndex(elapsed) {
      return Math.max(0, Math.min(frames.length - 1, elapsed * hz * pace / 1000));
    }

    function sample(elapsed) {
      const position = frameIndex(elapsed);
      const index = Math.floor(position);
      const fraction = position - index;
      const next = frames[Math.min(index + 1, frames.length - 1)];
      const visible = [];
      for (const [i, actor] of actors.entries()) {
        const from = frames[index][i];
        if (!from) continue;
        const to = next[i];
        const sign = from.slice(3).reduce((sum, v, j) => sum + v * to[j + 3], 0) < 0 ? -1 : 1;
        const pose = from.map((v, j) => v + ((j < 3 ? 1 : sign) * to[j] - v) * fraction);
        const rotation = pose.slice(3);
        const length = Math.hypot(...rotation);
        const normalized = rotation.map(n => n / length);
        actor.rotated = actor.geometry.vertices.map(vertex => camera(vertex, normalized));
        [actor.x, actor.y] = projection(pose[0], pose[1]);
        actor.offsetY = -pose[2] * scale * sin;
        actor.radius = scale;
        actor.groundShadow = true;
        actor.depth = pose[1] * sin + pose[2] * cos;
        actor.revealed = elapsed >= duration;
        visible.push(actor);
      }
      return visible.sort((a, b) => a.depth - b.depth);
    }

    function impact(previous, elapsed) {
      let peak = null;
      for (let i = Math.floor(frameIndex(previous)) + 1; i <= frameIndex(elapsed); i++) {
        if (hits[i] && (!peak || hits[i].strength > peak.strength)) peak = hits[i];
      }
      return peak ? Math.min(1.1, peak.strength / 12) : 0;
    }

    function drawImpacts(ctx, elapsed, color) {
      const position = frameIndex(elapsed);
      const tail = 14;
      ctx.save();
      ctx.strokeStyle = color;
      for (let i = Math.floor(Math.max(0, position - tail)); i <= position; i++) {
        const hit = hits[i];
        if (!hit?.onFloor || hit.strength < 7) continue;
        const t = (position - i) / tail;
        const [x, y] = projection(hit.x, hit.y);
        const radius = scale * (.18 + t * .98);
        ctx.globalAlpha = .31 * (1 - t) ** 2;
        ctx.lineWidth = 1.8 - t;
        ctx.beginPath();
        ctx.ellipse(x, y, radius, radius * .48, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let j = 0; j < 5; j++) {
          const angle = i * .71 + j * 2.4;
          const spread = radius * (1.05 + j * .1);
          const dx = Math.cos(angle) * spread;
          const dy = Math.sin(angle) * spread * .5;
          ctx.beginPath();
          ctx.moveTo(x + dx * .78, y + dy * .78 - 5 * Math.sin(Math.PI * t));
          ctx.lineTo(x + dx, y + dy - 8 * Math.sin(Math.PI * t));
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    return { duration, sample, impact, drawImpacts };
  }

  window.ddCreateDiceThrow = createDiceThrow;
})();
