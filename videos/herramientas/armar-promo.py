import json,sys
W=json.load(open(sys.argv[1])); OUT=sys.argv[2]
def words(n):
  ws=[list(w) for w in W['IMG_'+n]]
  for w in ws:
    if w[1]-w[0]>0.8: w[0]=round(w[1]-0.55,2)   # palabra "estirada" por silencio previo
  return ws
CIERRE={"titulo":"ESCUELA DE VERANO","subtitulo":"2026-27","datos":["Desde el 14 de diciembre","De 2 a 13 años","Pileta todos los días"],"cta":"¡Inscribite! Link en la bio"}
def armar(nombre,titulo,gancho,segs,fotos):
  tomas=[];subs=[];fts=[];t=0.0;pos={}
  for n,keep,chunks in segs:
    ws=words(n); runs=[]
    for i in keep:
      if runs and i==runs[-1][-1]+1 and ws[i][0]-ws[i-1][1]<=0.3: runs[-1].append(i)
      else: runs.append([i])
    for r in runs:
      a=max(0,ws[r[0]][0]-0.08); nxt=r[-1]+1
      b=ws[r[-1]][1]+0.12
      if nxt<len(ws) and nxt not in keep: b=min(b,ws[nxt][0]+0.02)
      tomas.append({"video":f"aldea-{n}.mp4","desde":round(a,3),"hasta":round(b,3)})
      for i in r: pos[(n,i)]=(t+ws[i][0]-a, t+ws[i][1]-a)
      t+=b-a
    for txt,i0,i1,dest in chunks:
      subs.append({"texto":txt,"inicio":round(pos[(n,i0)][0],2),"fin":round(pos[(n,i1)][1]+0.1,2),**({"destacar":dest} if dest else {})})
  subs.sort(key=lambda s:s["inicio"])
  for k in range(len(subs)-1):
    subs[k]["fin"]=round(min(max(subs[k]["fin"],subs[k+1]["inicio"]-0.05) if subs[k+1]["inicio"]-subs[k]["fin"]<0.4 else subs[k]["fin"], subs[k+1]["inicio"]),2)
  for foto,n,i0,i1 in fotos:
    fts.append({"foto":foto,"inicio":round(pos[(n,i0)][0]-0.05,2),"fin":round(pos[(n,i1)][1]+0.15,2)})
  g={"titulo":titulo,"gancho":gancho,"tomas":tomas,"subtitulos":subs,"fotos":fts,"cierre":CIERRE,"musica":"ritmo-entreno.mp3","volumenMusica":0.07}
  json.dump(g,open(f"{OUT}/{nombre}.json","w"),ensure_ascii=False,indent=1)
  print(nombre,round(t,1),'s',len(tomas),'tomas',len(subs),'subs')

armar("aldea-temporada","Arranca la temporada · Aldea","¡ARRANCA LA ESCUELA DE VERANO!",[
 ("5123",[0,1,2,3,4,5,6,10,11],[("Comienza la temporada",0,2,"temporada"),("2026 · 2027",3,6,None),("de Aldea",10,11,"aldea")]),
 ("5124",list(range(0,19)),[("Esta temporada",0,1,None),("se viene con toda",2,5,"toda"),("pileta,",6,6,"pileta"),("juego,",7,7,"juego"),("recreación",8,8,"recreación"),("y para los días",9,12,None),("de lluvia",13,14,"lluvia"),("tenemos una propuesta",15,17,None),("¡increíble!",18,18,"increíble")]),
 ("5126",list(range(0,14)),[("El 14 de diciembre",0,3,"14"),("¡arrancamos!",4,4,"arrancamos"),("Tenemos horarios",5,6,"horarios"),("por la mañana",7,9,"mañana"),("y por la tarde",10,13,"tarde")]),
 ("5125",list(range(2,19)),[("Tenemos un montón",2,4,"montón"),("de cosas nuevas",5,7,"nuevas"),("Te invitamos",8,11,None),("a inscribirte",12,13,"inscribirte"),("Hablanos",14,14,None),("y guardá tu lugar",15,18,"lugar")]),
 ("5121",list(range(0,8)),[("Asegurá tu lugar",0,2,"lugar"),("en la escuelita",3,5,None),("de verano",6,7,"verano")]),
],[("pileta-verano.jpg","5124",6,7),("clase-chicos.jpg","5124",8,9),("escuela-verano.jpg","5125",5,7),("patin-artistico.jpg","5126",7,9)])

armar("aldea-todo-en-la-app","Vos lo ves todo · Aldea","TU HIJO EN ALDEA Y VOS LO VES TODO",[
 ("5122",[2,3,4],[("¡Comienza la temporada!",2,4,"temporada")]),
 ("5127",list(range(1,36)),[("Tenemos un sistema",1,3,"sistema"),("de asistencia",4,7,"asistencia"),("seguimiento de pagos",8,10,"pagos"),("y demás",11,12,None),("en nuestro sitio web",13,16,"web"),("Entrá desde ahí",17,19,None),("te inscribís",20,21,"inscribís"),("y ves las novedades",22,26,"novedades"),("Subimos fotos",27,28,"fotos"),("ves el profe",29,31,"profe"),("que está a cargo",32,35,None)]),
 ("5129",list(range(0,23)),[("También quería contarte",0,2,None),("que si te quedás",3,7,None),("a jornada completa",8,14,"completa"),("tu hijo puede",15,17,"hijo"),("adquirir el menú",18,20,"menú"),("de Aldea",21,22,None)]),
 ("5126",list(range(5,14)),[("Horarios",5,6,"horarios"),("por la mañana",7,9,"mañana"),("y por la tarde",10,13,"tarde")]),
 ("5125",list(range(8,19)),[("Te invitamos",8,11,None),("a inscribirte",12,13,"inscribirte"),("Hablanos",14,14,None),("y guardá tu lugar",15,18,"lugar")]),
 ("5121",list(range(0,8)),[("Asegurá tu lugar",0,2,"lugar"),("en la escuelita",3,5,None),("de verano",6,7,"verano")]),
],[("clase-chicos.jpg","5127",27,28),("cantina-tarde.jpg","5129",19,22),("pileta-verano.jpg","5126",7,9)])
