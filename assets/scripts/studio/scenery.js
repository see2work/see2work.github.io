import * as T from '../../vendor/three/three.module.js';
// Original theatre scenery: pleated velvet geometry and nine separate turned plinths.
export function makeScenery(scene, camera) {
  const root = new T.Group(); root.name = 'Velvet wings and nine independent plinths'; scene.add(root);
  const velvet = new T.MeshPhysicalMaterial({ color:'#211C1D', roughness:1, sheen:.65, sheenColor:new T.Color('#62524B'), sheenRoughness:1, side:T.DoubleSide });
  const curtains = [-1, 1].map(side => {
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 144, 48), velvet);
    mesh.userData.side = side; mesh.name = side < 0 ? 'Left pleated velvet wing' : 'Right pleated velvet wing';
    root.add(mesh); return mesh;
  });
  const profiles = [new T.Vector2(.65,-.17),new T.Vector2(.76,-.15),new T.Vector2(.80,-.10),new T.Vector2(.80,-.045),new T.Vector2(.77,-.005),new T.Vector2(0,0)];
  const bodyGeo = new T.LatheGeometry(profiles, 64);
  const baseMat = new T.MeshStandardMaterial({color:'#66594c',roughness:.52,metalness:.26});
  const topMat = new T.MeshStandardMaterial({color:'#c6b89d',roughness:.72,metalness:.08});
  const rimMat = new T.MeshStandardMaterial({color:'#b58b52',roughness:.34,metalness:.65});
  const plinths = Array.from({length:9},(_,i)=> {
    const g = new T.Group(); g.name = `Independent plinth ${i+1}`;
    g.add(new T.Mesh(bodyGeo,baseMat));
    const top = new T.Mesh(new T.CircleGeometry(.762,64),topMat); top.rotation.x=-Math.PI/2;top.position.y=.003;g.add(top);
    const rim = new T.Mesh(new T.TorusGeometry(.772,.012,6,64),rimMat);rim.rotation.x=Math.PI/2;rim.position.y=-.008;g.add(rim);
    root.add(g); return g;
  });
  function resize(w,h) {
    const worldW=w/80, worldH=h/80;
    // Behind the cast, camera-facing pleats prevent the stage becoming another UI card.
    const center = camera.position.clone().add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(68));
    curtains.forEach(mesh=> {
      const side = mesh.userData.side, pos=mesh.geometry.attributes.position;
      for(let j=0;j<pos.count;j++) {
        const ix=j%145, iy=Math.floor(j/145), u=ix/144, v=iy/48;
        const inner=.38 + .09*Math.sin(Math.PI*v*.86);
        const x=side*(inner+(1-inner)*u)*worldW*.57;
        const y=(.5-v)*worldH*1.06;
        const z=.14*Math.sin(u*31+v*.32)+.045*Math.sin(u*73+v*.8)+.03*Math.sin(u*12-v*.45);
        pos.setXYZ(j,x,y,z);
      }
      pos.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
      mesh.position.copy(center);mesh.quaternion.copy(camera.quaternion);
    });
  }
  return {root,plinths,resize};
}
