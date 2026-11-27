import * as T from "../../vendor/three/three.module.js";
import { makeScenery } from "./scenery.js";
import { makeCharacter } from "./characters.js";
import { stations, layout } from "./manifest.js";
export function mountStage(container, { onReady, initialSelection = 0, initiallyPaused = false } = {}) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor("#0D0E11", 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "studio-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 2.625, -2.625, 0.1, 100);
  camera.position.set(0, 4, 16);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight("#FFF2D7", "#554032", 1.5));
  const key = new T.DirectionalLight("#FFF0D4", 2.5);
  key.position.set(-5, 9, 6);
  key.castShadow = false;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -13,
    right: 13,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 35,
  });
  key.shadow.bias = -0.001;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const fill = new T.DirectionalLight("#E3B38B", 1.6);
  fill.position.set(8, 4, -2);
  scene.add(fill);
  const actors = stations.map(makeCharacter);
  const scenery = makeScenery(scene,camera);
  const {plinths} = scenery;
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d"),
    gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, "rgba(9,6,4,.8)");
  gradient.addColorStop(0.4, "rgba(9,6,4,.38)");
  gradient.addColorStop(1, "rgba(9,6,4,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowTexture = new T.CanvasTexture(shadowCanvas);
  const shadows = [];
  actors.forEach((actor, i) => {
    actor.root.name = `See2Work-${stations[i].key}`;
    scene.add(actor.root);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.45, 1.05),
      new T.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    scene.add(shadow);
    shadows.push(shadow);
  });
  // Batch opaque character pieces by material without flattening their editable rig transforms.
  // The CPU keeps contact poses; the renderer submits the many costume pieces in a few material batches.
  const batches = [],
    buckets = new Map();
  for (const actor of actors)
    actor.root.traverse((mesh) => {
      if (
        !mesh.isMesh ||
        mesh.material.transparent ||
        Array.isArray(mesh.material)
      )
        return;
      const key = [
        mesh.material.roughness,
        mesh.material.metalness,
        mesh.material.side,
      ].join("/");
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(mesh);
    });
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const geometryKey = (mesh) =>
      mesh.geometry.uuid + "/" + mesh.material.color.getHexString();
    const geometries = new Map();
    for (const mesh of meshes) {
      const key = geometryKey(mesh);
      if (geometries.has(key)) continue;
      const g = mesh.geometry.index
          ? mesh.geometry.toNonIndexed()
          : mesh.geometry.clone(),
        color = mesh.material.color,
        values = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < values.length; i += 3) {
        values[i] = color.r;
        values[i + 1] = color.g;
        values[i + 2] = color.b;
      }
      g.setAttribute("color", new T.BufferAttribute(values, 3));
      geometries.set(key, g);
    }
    const vertexCount = [...geometries.values()].reduce(
        (sum, g) => sum + g.attributes.position.count,
        0,
      ),
      batchMaterial = meshes[0].material.clone();
    batchMaterial.color.set("#FFFFFF");
    batchMaterial.vertexColors = true;
    const batch = new T.BatchedMesh(
      meshes.length,
      vertexCount,
      0,
      batchMaterial,
    );
    batch.frustumCulled = false;
    batch.perObjectFrustumCulled = false;
    batch.sortObjects = false;
    batch.name = "Costume material batch";
    const ids = new Map();
    for (const [key, geometry] of geometries) {
      ids.set(key, batch.addGeometry(geometry));
      geometry.dispose();
    }
    const instances = meshes.map((mesh) => {
      const id = batch.addInstance(ids.get(geometryKey(mesh)));
      mesh.layers.set(1);
      return { mesh, id };
    });
    scene.add(batch);
    batches.push({ batch, instances });
  }
  function syncBatches() {
    scene.updateMatrixWorld(true);
    for (const { batch, instances } of batches)
      for (const { mesh, id } of instances) {
        let shown = true;
        for (let n = mesh; n; n = n.parent)
          if (!n.visible) {
            shown = false;
            break;
          }
        batch.setVisibleAt(id, shown);
        if (shown) batch.setMatrixAt(id, mesh.matrixWorld);
      }
  }
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 256;
  const poolCtx = poolCanvas.getContext("2d"),
    poolGradient = poolCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
  poolGradient.addColorStop(0, "rgba(255,221,158,.42)");
  poolGradient.addColorStop(0.3, "rgba(255,221,158,.22)");
  poolGradient.addColorStop(0.7, "rgba(255,221,158,.06)");
  poolGradient.addColorStop(1, "rgba(255,221,158,0)");
  poolCtx.fillStyle = poolGradient;
  poolCtx.fillRect(0, 0, 256, 256);
  const pool = new T.Mesh(
    new T.PlaneGeometry(2.3, 2.5),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(poolCanvas),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  scene.add(pool);
  const spotlight = new T.SpotLight("#FFD36D", 11, 15, 0.38, 1, 1);
  scene.add(spotlight, spotlight.target);
  let lost = false;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    container.dataset.renderer = "poster";
    cancelAnimationFrame(frame);
    frame = 0;
  });
  let width = 0,
    height = 0,
    positions = [],
    selection = T.MathUtils.clamp(initialSelection, 0, stations.length - 1),
    preview = -1,
    selectedView = false,
    paused = initiallyPaused,
    visible = true,
    frame = 0,
    last = 0,
    start = 0,
    end = 0,
    weight = 0,
    oldIndex = -1,
    oldWeight = 0,
    oldPhase = 0,
    rail = selection,
    blinkEnd = 0,
    blinkIndex = 0,
    idleIndex = 0;
  let pointer = null, ready = false;
  const gaze = actors.map(() => ({ x: 0, y: 0 }));
  const projectedFace = new T.Vector3();
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
    ray = new T.Raycaster();
  function point(x, y) {
    ray.setFromCamera(
      new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
      camera,
    );
    const p = new T.Vector3();
    ray.ray.intersectPlane(plane, p);
    return p;
  }
  function resize() {
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 620 ? 1.5 : 2));
    renderer.setSize(width, height, false);
    const extent = height / 80;
    camera.left = -width / 160;
    camera.right = width / 160;
    camera.top = extent / 2;
    camera.bottom = -extent / 2;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    positions = layout(width, height);
    const small = width < 620,
      scale = small ? Math.min(.85, width / 358 * .85) : Math.min(1.42, (width / 1140) * 1.36);
    actors.forEach((a, i) => {
      const p = positions[i],
        v = point(p.x, p.y);
      a.root.position.copy(v);
      a.root.position.y = -0.1;
      a.root.scale.set(scale * 1.08, scale, scale);
      plinths[i].position.copy(v);
      plinths[i].scale.setScalar(scale);
      shadows[i].position.x = v.x;
      shadows[i].position.z = v.z + 0.04;
      shadows[i].scale.setScalar(scale);
    });
    scenery.resize(width,height);
    shadows.forEach(s => s.visible = true);
    actors.forEach(a => a.root.visible = true);
    positionLight();
    draw();
    if (!ready) {
      ready = true;
      container.dataset.renderer = "webgl";
      onReady?.();
    }
  }
  function draw() {
    if (lost) return;
    syncBatches();
    renderer.render(scene, camera);
    container.dataset.drawCalls = renderer.info.render.calls;
    container.dataset.triangles = renderer.info.render.triangles;
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(40, now - last || 16);
    last = now;
    let animate = false;
    const active = preview >= 0 ? preview : selection;
    if (!paused && now < end) {
      weight = Math.min(1, weight + dt / 120);
      actors[active].pose(
        Math.min(1, (now - start) / stations[active].duration),
        weight,
      );
      animate = true;
    } else if (!paused && weight > 0) {
      weight = Math.max(0, weight - dt / 220);
      actors[active].pose(1, weight);
      animate = weight > 0;
    }
    if (oldIndex >= 0 && oldWeight > 0) {
      oldWeight = Math.max(0, oldWeight - dt / 180);
      actors[oldIndex].pose(oldPhase, oldWeight);
      animate = true;
    }
    // Gaze is independent of the occupational gesture; every face has its own
    // projected origin, so the entire cast looks at the actual pointer location.
    scene.updateMatrixWorld(true);
    actors.forEach((actor, i) => {
      let tx = 0,
        ty = 0;
      if (pointer && !paused) {
        actor.face.getWorldPosition(projectedFace).project(camera);
        const x = ((projectedFace.x + 1) * width) / 2,
          y = ((1 - projectedFace.y) * height) / 2;
        tx = T.MathUtils.clamp((pointer.x - x) / 170, -1, 1);
        ty = T.MathUtils.clamp((y - pointer.y) / 140, -1, 1);
      }
      const g = gaze[i],
        ease = 1 - Math.exp(-dt / 65);
      if (!paused) {
        g.x += (tx - g.x) * ease;
        g.y += (ty - g.y) * ease;
        if (Math.abs(tx - g.x) + Math.abs(ty - g.y) > 0.004) animate = true;
      }
      const blinking = !paused && i === blinkIndex && now < blinkEnd;
      const lid = blinking
        ? Math.max(0.08, Math.abs(((blinkEnd - now) / 180) * 2 - 1))
        : 1;
      actor.look(g, lid);
      if (blinking) animate = true;
    });
    if (now >= blinkEnd) blinkEnd = 0;
    positionLight();
    draw();
    if (animate) frame = requestAnimationFrame(tick);
  }
  function positionLight() {
    const l = Math.floor(rail),
      t = rail - l;
    const target = actors[l].root.position
      .clone()
      .lerp(actors[Math.min(8, l + 1)].root.position, t);
    spotlight.target.position.copy(target).add(new T.Vector3(0, 0.5, 0));
    spotlight.position.copy(target).add(new T.Vector3(0, 5, 1));
    pool.position.set(target.x, 0.012, target.z + 0.06);
    pool.scale.setScalar(width < 620 ? .85 : 1.3);
    pool.visible = true;
  }
  function request() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function perform(i) {
    if (paused) return;
    const now = performance.now();
    const old = preview >= 0 ? preview : selection;
    if (old !== i && weight > 0) {
      oldIndex = old;
      oldWeight = weight;
      oldPhase = Math.min(1, (now - start) / stations[old].duration);
    }
    preview = i;
    start = now;
    end = now + stations[i].duration;
    weight = 0;
    request();
  }
  function select(i, { play = true } = {}) {
    selection = i;
    if (play) perform(i);
    else {
      preview = -1;
      actors.forEach((a) => a.pose());
      request();
    }
    if (selectedView) resize();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  const intersection = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) request();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    { threshold: 0 },
  );
  intersection.observe(container);
  const idle = setInterval(() => {
    if (
      paused ||
      !visible ||
      document.hidden ||
      document.querySelector("dialog[open]") ||
      selectedView ||
      performance.now() < end
    )
      return;
    blinkIndex = idleIndex % actors.length;
    blinkEnd = performance.now() + 180;
    // Occupational performances are reserved for explicit selection; idle is a quiet blink.
    idleIndex++;
    request();
  }, 3700);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else request();
  });
  resize();
  return {
    select,
    perform,
    setRail(value) {
      rail = value;
      request();
    },
    setGaze(value) {
      pointer = value;
      if (!paused) request();
    },
    gazeState() {
      return actors.map((actor, i) => ({
        key: actor.station.key,
        x: gaze[i].x,
        y: gaze[i].y,
        rotation: actor.root.rotation.y,
      }));
    },
    setPaused(value) {
      paused = value;
      if (value) {
        end = 0;
        weight = 0;
        oldWeight = 0;
        blinkEnd = 0;
        actors.forEach((a, i) => {
          a.pose();
          gaze[i] = { x: 0, y: 0 };
          a.look();
        });
        draw();
      }
    },
    setDetail(value) {
      selectedView = value;
      resize();
    },
    async exportGLB() {
      const { GLTFExporter } = await import(
        "../../vendor/three/GLTFExporter.js"
      );
      const authored = new T.Scene();
      authored.name = "See2Work Working Stage";
      actors.forEach((a) => {
        const copy = a.root.clone();
        copy.visible = true;
        copy.traverse((n) => n.layers.set(0));
        authored.add(copy);
      });
      const stageCopy = scenery.root.clone();
      stageCopy.name = "Independent circular plinths and velvet wings";
      authored.add(stageCopy);
      return new GLTFExporter().parseAsync(authored, {
        binary: true,
        onlyVisible: false,
      });
    },
    portrait(index) {
      const portraitScene = new T.Scene();
      portraitScene.background = new T.Color("#0D0E11");
      const actor = actors[index].root.clone();
      actor.traverse(n => n.layers.set(0));
      actor.position.set(0,-.1,0); actor.scale.set(1.08,1,1); actor.visible=true;
      portraitScene.add(actor);
      const base = plinths[index].clone();base.position.set(0,0,0);base.scale.setScalar(1);portraitScene.add(base);
      portraitScene.add(new T.HemisphereLight("#FFF2D7","#554032",1.5));
      const light = new T.DirectionalLight("#FFF0D4",3);light.position.set(-3,5,5);portraitScene.add(light);
      const cam = new T.OrthographicCamera(-.92,.92,.92,-.92,.1,100);cam.position.set(0,2.5,10);cam.lookAt(0,.56,0);
      const originalSize = renderer.getSize(new T.Vector2()), originalRatio=renderer.getPixelRatio();
      renderer.setPixelRatio(1);renderer.setSize(300,300,false);renderer.render(portraitScene,cam);
      const image=canvas.toDataURL("image/png");
      renderer.setPixelRatio(originalRatio);renderer.setSize(originalSize.x,originalSize.y,false);draw();
      return image;
    },
    snapshot() {
      draw();
      return canvas.toDataURL("image/png");
    },
    stats() {
      return {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
    },
    destroy() {
      clearInterval(idle);
      observer.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(frame);
      renderer.dispose();
      canvas.remove();
    },
  };
}
