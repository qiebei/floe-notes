// A deterministic ink landscape for the removable example entry.
export function lake(){
  let seed=27
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  let art='<rect width="1200" height="460" fill="#e4e8de"/><circle cx="786" cy="112" r="58" fill="#fffbed"/>'
  function path(d,c,o=1){art+='<path d="'+d+'" fill="'+c+'" opacity="'+o+'"/>'}
  function ridge(points,c,depth,base=310){
    const edge=[]
    function split(x,y,a,b,d){
      if(d<=0){edge.push([x,y]);return}
      const mid=(y+b)/2+(rand()-.5)*(a-x)*.25
      split(x,y,(x+a)/2,mid,d-1)
      split((x+a)/2,mid,a,b,d-1)
    }
    for(let j=1;j<points.length;j++) split(...points[j-1],...points[j],depth)
    edge.push(points.at(-1))
    path('M'+edge.join(' L')+' V'+base+' H0Z',c)
    return edge
  }
  ridge([[0,116],[166,145],[360,63],[431,106],[491,89],[651,182],[877,97],[914,124],[1021,57],[1200,139]],'#c1d2cd',6)
  const peaks=ridge([[0,180],[190,121],[228,136],[320,83],[350,106],[442,44],[508,118],[537,106],[686,214],[830,167],[970,103],[1200,156]],'#8daea9',6)
  for(const [x,y] of peaks){
    if(y<140)path('M'+x+' '+y+'l'+(rand()*22-43)+' '+(rand()*55+12)+' 13 -25Z','#f6f5e8',rand()*.85)
  }
  ridge([[0,119],[225,173],[385,223],[520,194],[715,251],[891,198],[1200,87]],'#749b98',7)
  ridge([[0,166],[327,224],[584,266],[810,233],[1047,177],[1200,147]],'#497976',7)
  art+='<rect y="274" width="1200" height="186" fill="#a8c8c1"/>'
  for(let j=0;j<1200;j++){
    const x=rand()*1200,y=rand()*186
    path('M'+x+' '+(274+y)+'h'+(rand()*97)+'v'+(rand()*3)+'H'+x+'Z', Math.abs(x-750)<rand()*160?'#fffde5':rand()<.5?'#427c7a':'#e0ebe1',rand()*.6)
  }
  function pine(x,y,h,c){
    path('M'+x+' '+y+'l0 -'+h+' 3 '+h+'Z',c)
    for(let k=1;k<12;k++){
      const w=h*(.015+k*.009),a=y-h+k*h/14
      path('M'+x+' '+(a-h*.13)+'l'+(-w*rand()-w*.5)+' '+h*.22+' '+w+' -'+h*.035+' '+w*1.4+' '+h*.035+'Z',c)
    }
  }
  for(const side of [1,-1]){
    const w=side===1?510:398
    for(let j=0;j<w;j+=2){
      const x=side===1?j:1200-j,y=side===1?298:286
      const h=(1-j/w)**1.3*104+rand()*19
      pine(x,y,h,'#305e5c')
      path('M'+x+' '+y+'h3l-2 '+h*rand()*.7+'Z','#376967',.35)
    }
  }
  for(let j=0;j<120;j++){
    const x=rand()*1200
    if(x>330&&x<975)continue
    const t=x<330?1-x/330:(x-975)/225
    pine(x,490,(70+rand()*250)*t+rand()*40,'#153f40')
  }
  for(const [x,y] of [[699,97],[649,72],[617,94],[737,67]])path('M'+x+' '+y+'q10 -4 17 3q8 -10 18 -9q-12 3 -17 14'+'q-7 -7 -18 -8','#335756')
  return new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 460"><filter id="grain"><feTurbulence baseFrequency=".56" numOctaves="3" stitchTiles="stitch"/></filter>'+art+'<rect width="100%" height="100%" filter="url(#grain)" opacity=".17"/></svg>'],{type:'image/svg+xml'})
}
