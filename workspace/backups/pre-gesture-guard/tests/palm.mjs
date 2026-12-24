// Hand landmarks read from the mirrored 4:3 preview. No camera images are stored.
const points=[[301,454],[224,426],[159,376],[97,339],[43,317],[219,267],[182,187],[158,132],[138,84],[274,257],[262,159],[252,93],[245,34],[326,269],[338,176],[341,110],[339,50],[371,307],[424,248],[461,209],[490,168]]
export function palm(dx=0) {
  return {aspect:4/3,handedness:'Right',landmarks:points.map(([x,y])=>({x:1-(x+320)/1024+dx,y:(y+240)/768,z:0}))}
}
