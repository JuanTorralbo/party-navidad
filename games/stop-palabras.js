// Palabras que usan los bots en Stop: letra -> [nombre, animal, comida, lugar, cosa, profesión].
const raw = `
A|Ana,Álvaro,Antonio|ardilla,águila,abeja|arroz,aceitunas,atún|Alicante,Argentina,Ávila|armario,alfombra,abanico|abogada,actor,arquitecta
B|Beatriz,Borja,Blanca|burro,ballena,búho|bacalao,bizcocho,berenjena|Barcelona,Bolivia,Burgos|botella,bombilla,banco|bombera,barbero,bailarín
C|Carmen,Carlos,Celia|caballo,cocodrilo,conejo|croquetas,chocolate,cordero|Córdoba,Colombia,Cuenca|cama,cuchara,cojín|cocinero,cartera,carpintero
D|David,Diana,Daniel|delfín,dromedario,dragón|dátiles,dorada,dulce de leche|Dinamarca,Dublín,Denia|ducha,despertador,dado|dentista,detective,diseñadora
E|Elena,Eduardo,Eva|elefante,erizo,escarabajo|ensalada,espinacas,empanada|Egipto,España,Estepona|escoba,espejo,enchufe|enfermera,electricista,escritora
F|Fernando,Fátima,Felipe|foca,flamenco,faisán|flan,fresas,fabada|Francia,Formentera,Florencia|farola,fregona,florero|farmacéutica,fontanero,fotógrafa
G|Gloria,Gonzalo,Gema|gato,gallina,gorila|gambas,garbanzos,gazpacho|Granada,Grecia,Gijón|grifo,guitarra,gafas|ganadera,guía,granjero
H|Hugo,Helena,Héctor|hormiga,hipopótamo,halcón|huevos,helado,higos|Huelva,Holanda,Huesca|horno,hamaca,hucha|herrero,hostelera,historiador
J|Juan,Julia,Jorge|jirafa,jabalí,jilguero|jamón,judías,jengibre|Japón,Jaén,Jamaica|jarrón,jabón,juguete|jardinero,jueza,joyero
L|Lucía,Luis,Laura|león,lobo,loro|lentejas,langostinos,lechuga|Lugo,Lisboa,León|lámpara,libro,llave|librera,locutor,limpiador
M|María,Miguel,Marta|mono,mariposa,murciélago|mazapán,macarrones,mandarina|Madrid,México,Málaga|mesa,manta,microondas|médica,maestro,mecánico
N|Natalia,Nicolás,Nuria|nutria,narval,nécora|naranja,nueces,natillas|Navarra,Noruega,Nerja|nevera,naipes,navaja|notaria,nadador,niñera
O|Olga,Óscar,Olivia|oso,oveja,orangután|ostras,orejones,olivas|Oviedo,Oslo,Orense|olla,ordenador,orinal|oculista,obrera,orfebre
P|Pablo,Paula,Pedro|perro,pingüino,pato|polvorones,paella,pavo|Portugal,París,Palencia|puerta,plato,paraguas|panadero,piloto,profesora
R|Rosa,Raúl,Rocío|rana,ratón,reno|roscón,rape,rosquillas|Roma,Rumanía,Ronda|reloj,radio,regadera|repartidora,recepcionista,reportero
S|Sara,Sergio,Sofía|serpiente,sapo,saltamontes|sopa,sardinas,solomillo|Sevilla,Suecia,Soria|silla,sofá,sartén|soldado,sastre,secretaria
T|Teresa,Tomás,Tania|tigre,tortuga,toro|turrón,tortilla,tomate|Toledo,Turquía,Teruel|taza,televisor,tenedor|taxista,torero,traductora
V|Valeria,Víctor,Vicente|vaca,víbora,visón|vino,vieiras,verduras|Valencia,Venecia,Vigo|ventana,vaso,vela|veterinaria,vendedor,violinista`;
module.exports = Object.fromEntries(raw.trim().split('\n').map(l => { const [ch, ...rest] = l.split('|'); return [ch, rest.map(r => r.split(','))]; }));
