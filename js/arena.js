// Clamp the moving body to the arena walls and ceiling without adding energy.
export function enforceArenaBounds(body,width,ceiling=8){
 if(body.x<0){body.x=0;if(body.vx<0)body.vx=0;}
 if(body.x>width-body.w){body.x=width-body.w;if(body.vx>0)body.vx=0;}
 if(body.y<ceiling){body.y=ceiling;if(body.vy<0)body.vy=0;}
}
