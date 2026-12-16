// Approximate search areas and model footprints; no listing pin is a surveyed boundary.
const a = Math.PI / 6, ux = Math.cos(a), uz = Math.sin(a);
// Main roof traced on the March aerial. Local x runs along the shop row.
const cx=260-51*ux+55*uz, cz=-265-51*uz-55*ux;
export const diningPoint=(x,z)=>({x:cx+x*ux-z*uz,z:cz+x*uz+z*ux});
// Pond-facing court behind the west wing. The drone constrains its orientation
// better than the old GPS stamp. Positive local z faces back toward the cafe.
export const treePoint=(x,z)=>diningPoint(-34-x,49-z);
const treeCentre=treePoint(0,0), treeEye=treePoint(6,34);
const stop=(x,z,tx,tz)=>({...diningPoint(x,z),look:{...diningPoint(tx,tz),y:2.25}});
function overview(title,sub,x,z) {
  const p=diningPoint(x,z), camera=diningPoint(x-24,z-38);
  return {title,sub,target:[p.x,2,p.z],pos:[camera.x,29,camera.z],min:12,max:110,fog:[115,430],walkFog:[90,400],shadow:[p.x,p.z,65]};
}
export const FOOD_FOOTPRINTS = [
  {id:'treeCanteen', ...treeCentre,hu:17,hv:19,ux:-ux,uz:-uz},
  {id:'secFood', x:cx,z:cz,hu:31,hv:12,ux,uz},
  {id:'roadFood', x:-166, z:115, hu:20, hv:8, ux:1, uz:0},
  {id:'drumFood', x:127, z:143, hu:10, hv:8, ux:1, uz:0},
  {id:'hostelFood', x:-193, z:19, hu:12, hv:5, ux:1, uz:0},
];
export function inFoodSite(x,z,pad=0) {
  const dx=x-cx,dz=z-cz;
  if(Math.abs(dx*ux+dz*uz+35)<18+pad && Math.abs(-dx*uz+dz*ux-10)<20+pad) return true;
  return FOOD_FOOTPRINTS.some(f=>{const dx=x-f.x,dz=z-f.z; return Math.abs(dx*f.ux+dz*f.uz)<=f.hu+pad && Math.abs(-dx*f.uz+dz*f.ux)<=f.hv+pad;});
}
export const FOOD_SPAWNS = {
  treeCanteen:{...treePoint(-3.5,13.8),look:{...treePoint(-3.5,-9),y:1.55}},
  secFood:stop(-15,-7,1,4), cafe:stop(-45,58.5,-45.1,66.5),
  roadFood:{x:-166,z:110,look:{x:-166,y:2,z:115}}, drumFood:{x:127,z:137,look:{x:127,y:2,z:143}}, hostelFood:{x:-193,z:14,look:{x:-193,y:2,z:19}}
};
export const FOOD_VIEWS = {
  treeCanteen:{title:'Tree Canteen',sub:'Outdoor seating / Approximate location',target:[treeCentre.x,1.5,treeCentre.z],pos:[treeEye.x,33,treeEye.z],min:10,max:105,fog:[115,430],walkFog:[90,400],shadow:[treeCentre.x,treeCentre.z,60]},
  secFood:overview('Engineering canteen','Flared canopy / Approximate roof outline',0,0),
  cafe:overview('Engineering Cafe','Shop No. 2 on the map / Storefront unverified',-45,64),
  roadFood:{title:'Roadside food stalls',sub:'Approximate location  /  Roadside panorama',target:[-166,2,115],pos:[-185,15,91],min:12,max:100,fog:[115,430],walkFog:[90,400],shadow:[-166,115,45]},
  drumFood:{title:'Drum seating court',sub:'Approximate location  /  Photo-based reconstruction',target:[127,2,143],pos:[112,14,125],min:12,max:100,fog:[115,430],walkFog:[90,400],shadow:[127,143,40]},
  hostelFood:{title:'Hostel-side kiosks',sub:'Approximate location  /  Map listings and photos',target:[-193,2,19],pos:[-180,13,3],min:12,max:100,fog:[115,430],walkFog:[90,400],shadow:[-193,19,40]},
};
