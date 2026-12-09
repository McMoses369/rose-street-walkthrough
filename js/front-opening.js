// Photo-reference architecture update. Existing finishes and furniture are preserved.
// Shape is supported by the supplied listing photos; dimensions are provisional model-space estimates.
export const OPENING={x:0,z0:-3.60,z1:3.60,ceiling:2.60,side:.28,header:.18,clip:.32,depth:.14};
export default function initFrontOpening(ctx){
 const {THREE,world,scene,colliders}=ctx;
 if(scene.getObjectByName('RoseStreetPhotoOpening'))return;
 const wall=world.getObjectByName('Walls_WallFrontRoom')?.material;
 const materials=[];world.traverse(o=>{if(o.isMesh)materials.push(...(Array.isArray(o.material)?o.material:[o.material]));});
 const trim=materials.find(m=>m.name==='WhiteTrim');
 if(!wall||!trim)throw Error('Existing wall and trim materials required; no replacement palette is introduced');
 const c=OPENING,g=new THREE.Group();g.name='RoseStreetPhotoOpening';
 g.userData.reference='User-supplied Zillow photos 4/11 and 5/11; opening proportions provisional';
 function box(name,z,y,w,h,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(c.depth,h,w),mat);m.name=name;m.position.set(c.x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
 for(const [name,z]of [['back',c.z0+c.side/2],['front',c.z1-c.side/2]]){
  box('Opening_side_'+name,z,c.ceiling/2,c.side,c.ceiling,wall);
  const poly=[[c.x-c.depth/2,z-c.side/2],[c.x+c.depth/2,z-c.side/2],[c.x+c.depth/2,z+c.side/2],[c.x-c.depth/2,z+c.side/2]];
  colliders.push({id:'photo-opening-'+name,poly,active:true});
 }
 box('Opening_header',(c.z0+c.z1)/2,c.ceiling-c.header/2,c.z1-c.z0,c.header,wall);
 for(const end of [0,1]){
  const z=end?c.z1-c.side:c.z0+c.side,sgn=end?-1:1,y=c.ceiling-c.header;
  const shape=new THREE.Shape();shape.moveTo(z,y);shape.lineTo(z,y-c.clip);shape.lineTo(z+sgn*c.clip,y);shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:c.depth,bevelEnabled:false});
  // Shape's horizontal coordinate is world Z; extrusion becomes the X thickness.
  geo.rotateY(-Math.PI/2);geo.translate(c.x+c.depth/2,0,0);
  const m=new THREE.Mesh(geo,wall);m.name='Opening_clipped_corner_'+end;m.castShadow=true;m.receiveShadow=true;g.add(m);
  const a=new THREE.Vector3(c.x,y-c.clip,z),b=new THREE.Vector3(c.x,y,z+sgn*c.clip);
  const band=new THREE.Mesh(new THREE.BoxGeometry(c.depth+.02,.035,a.distanceTo(b)),trim);
  band.position.copy(a).add(b).multiplyScalar(.5);band.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),b.clone().sub(a).normalize());g.add(band);
 }
 scene.add(g);
 // Enrich the existing entrance/front-room fixture with a hanging chandelier silhouette.
 // Reuse the model's own brass and frosted-glass finishes; retain the original fixture/light.
 const fixture=world.getObjectByName('FrontRoomCeilingLight');
 if(fixture){const brass=materials.find(m=>m.name==='Brass');const glass=materials.find(m=>m.name==='FrostedGlass');
  if(brass&&glass){const cg=new THREE.Group();cg.name='PhotoReferenceChandelier';fixture.add(cg);
   const stem=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.36,10),brass);stem.position.y=-.22;cg.add(stem);
   for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a)*.30,z=Math.sin(a)*.30;
    const path=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.38,0),new THREE.Vector3(x*.6,-.48,z*.6),new THREE.Vector3(x,-.38,z)]);
    cg.add(new THREE.Mesh(new THREE.TubeGeometry(path,10,.012,6,false),brass));
    const cup=new THREE.Mesh(new THREE.CylinderGeometry(.045,.025,.06,12),brass);cup.position.set(x,-.36,z);cg.add(cup);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.027,10,8),glass);bulb.scale.y=2;bulb.position.set(x,-.28,z);cg.add(bulb);
   }
  }
 }
 return {opening:c,reference:g.userData.reference};
}
