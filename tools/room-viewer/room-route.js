const spacing=.12;
const columns=Math.floor(7.6/spacing)+1;
const rows=Math.round(4.8/spacing)+1;
const cellCount=columns*rows;
const connectorReach=spacing*3;
const platformLinkCells=4;
const neighborOffsets=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];

function precedes(a,b) {
  if (a.total!==b.total) return a.total<b.total;
  if (a.remaining!==b.remaining) return a.remaining<b.remaining;
  return a.cell<=b.cell;
}

function push(heap,entry) {
  let index=heap.length;
  heap.push(entry);
  while (index>0) {
    const parent=(index-1)>>1;
    if (precedes(heap[parent],entry)) break;
    heap[index]=heap[parent];
    index=parent;
  }
  heap[index]=entry;
}

function pop(heap) {
  const first=heap[0];
  const last=heap.pop();
  if (!heap.length) return first;
  let index=0;
  while (index*2+1<heap.length) {
    let child=index*2+1;
    if (child+1<heap.length && precedes(heap[child+1],heap[child])) child++;
    if (precedes(last,heap[child])) break;
    heap[index]=heap[child];
    index=child;
  }
  heap[index]=last;
  return first;
}

const id=(column,row)=>row*columns+column;
const xAt=cell=>(cell%columns)*spacing;
const zAt=cell=>-Math.floor(cell/columns)*spacing;
const within=(column,row)=>column>=0 && column<columns && row>=0 && row<rows;

// Link arbitrary world points to nearby grid cells. Test the leg in its
// traveled direction so stepping down from a platform can be one-way.
function connectors(x,z,standable,canTravel,departing) {
  const cells=[];
  const column=Math.round(x/spacing),row=Math.round(-z/spacing);
  for (let r=row-3;r<=row+3;r++) {
    for (let c=column-3;c<=column+3;c++) {
      if (!within(c,r)) continue;
      const cell=id(c,r),cellX=xAt(cell),cellZ=zAt(cell);
      const distance=Math.hypot(x-cellX,z-cellZ);
      if (distance>connectorReach || !standable(cell)) continue;
      const connected=distance<.00001 || (departing ?
        canTravel(x,z,cellX,cellZ) : canTravel(cellX,cellZ,x,z));
      if (connected) cells.push({cell,distance});
    }
  }
  return cells;
}

function shorten(points,fromX,fromZ,canTravel) {
  const waypoints=[];
  let index=0;
  while (index<points.length) {
    let next=points.length-1;
    while (next>index && !canTravel(fromX,fromZ,points[next].x,points[next].z)) next--;
    const point=points[next];
    if (next===points.length-1 || Math.hypot(point.x-fromX,point.z-fromZ)>.00001) waypoints.push(point);
    fromX=point.x;
    fromZ=point.z;
    index=next+1;
  }
  return waypoints;
}

export function createRoomRouter(canStand,canTravel) {
  return function route(fromX,fromZ,targetX,targetZ) {
    if (!canStand(targetX,targetZ)) return null;
    const target={x:targetX,z:targetZ};
    if (Math.hypot(targetX-fromX,targetZ-fromZ)<.00001 || canTravel(fromX,fromZ,targetX,targetZ)) return [target];

    const available=new Int8Array(cellCount);
    function standable(cell) {
      if (!available[cell]) available[cell]=canStand(xAt(cell),zAt(cell)) ? 1 : -1;
      return available[cell]===1;
    }
    const departures=connectors(fromX,fromZ,standable,canTravel,true);
    const arrivals=new Set(connectors(targetX,targetZ,standable,canTravel,false).map(({cell})=>cell));
    if (!departures.length || !arrivals.size) return null;

    const cost=new Float64Array(cellCount).fill(Infinity);
    const previous=new Int32Array(cellCount).fill(-1);
    const open=[];
    function queue(cell,distance,from) {
      if (distance>=cost[cell]) return;
      const remaining=Math.hypot(xAt(cell)-targetX,zAt(cell)-targetZ);
      cost[cell]=distance;
      previous[cell]=from;
      push(open,{cell,distance,remaining,total:distance+remaining});
    }
    for (const {cell,distance} of departures) queue(cell,distance,-1);
    while (open.length) {
      const {cell,distance}=pop(open);
      if (distance!==cost[cell]) continue;
      if (arrivals.has(cell)) {
        const points=[target];
        for (let step=cell;step!==-1;step=previous[step]) points.push({x:xAt(step),z:zAt(step)});
        points.reverse();
        return shorten(points,fromX,fromZ,canTravel);
      }
      const column=cell%columns,row=Math.floor(cell/columns);
      for (const [dx,dz] of neighborOffsets) {
        let c=column+dx,r=row+dz,span=1;
        // Stepping off a platform may cross its padded boundary, where there
        // is no safe point to pause. Check the whole directed move instead.
        while (within(c,r) && !standable(id(c,r)) && span<platformLinkCells) {
          c+=dx;
          r+=dz;
          span++;
        }
        if (!within(c,r)) continue;
        if (span===1 && dx && dz && (!standable(id(c,row)) || !standable(id(column,r)))) continue;
        const next=id(c,r),stepCost=distance+spacing*span*Math.hypot(dx,dz);
        if (stepCost>=cost[next] || !standable(next) || !canTravel(xAt(cell),zAt(cell),xAt(next),zAt(next))) continue;
        queue(next,stepCost,cell);
      }
    }
    return null;
  };
}
