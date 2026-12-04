
const $=id=>document.getElementById(id);
const defaultChars=$('chars').value;
let glyphs=[],settings={};
function uniqueChars(s){return [...new Set([...s].filter(c=>c!=='\n'&&c!=='\r'))]}
function getSettings(){return {font:$('font').value,size:Math.max(8,+$('size').value||48),w:Math.max(16,+$('cellW').value||64),h:Math.max(16,+$('cellH').value||64),color:$('color').value,gap:Math.max(0,+$('gap').value||0),transparent:$('transparent').checked}}
function drawGlyph(ch,st){
 const c=document.createElement('canvas');c.width=st.w;c.height=st.h;
 const x=c.getContext('2d');
 if(!st.transparent){x.fillStyle='#ffffff';x.fillRect(0,0,c.width,c.height)}
 x.fillStyle=st.color;x.font=`${st.size}px "${st.font}"`;x.textAlign='center';x.textBaseline='middle';
 x.fillText(ch,st.w/2,st.h/2);
 return c;
}
function safeName(ch,i){const names={' ':'space','\t':'tab','/':'slash','\\':'backslash',':':'colon','?':'question','*':'asterisk','"':'quote','<':'less_than','>':'greater_than','|':'pipe'};return names[ch]||`char_${i+1}_${ch.codePointAt(0).toString(16).toUpperCase()}`}
function downloadBlob(blob,name){const a=document.createElement('a');const u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function canvasBlob(c){return new Promise(resolve=>c.toBlob(resolve,'image/png'))}
$('fromText').onclick=()=>{$('chars').value=uniqueChars($('sample').value).join('');$('status').textContent='Символы извлечены из текста.'}
$('defaults').onclick=()=>{$('chars').value=defaultChars}
$('generate').onclick=()=>{
 const chars=uniqueChars($('chars').value);settings=getSettings();glyphs=chars.map((ch,i)=>({ch,name:safeName(ch,i),canvas:drawGlyph(ch,settings)}));
 $('preview').innerHTML='';glyphs.forEach((g,i)=>{const d=document.createElement('div');d.className='glyph';const c=document.createElement('canvas');c.width=settings.w;c.height=settings.h;c.getContext('2d').drawImage(g.canvas,0,0);const s=document.createElement('small');s.textContent=`${i+1}. ${g.ch===' '?'␠':g.ch} — ${g.name}`;d.append(c,s);d.title='Скачать '+g.name;d.onclick=async()=>downloadBlob(await canvasBlob(g.canvas),g.name+'.png');$('preview').append(d)});
 $('sheet').disabled=!glyphs.length;$('json').disabled=!glyphs.length;$('individual').disabled=!glyphs.length;$('zip').disabled=!glyphs.length;
 $('status').textContent=`Готово: ${glyphs.length} уникальных символов. Нажми на карточку для скачивания одного PNG.`;
};
$('sheet').onclick=async()=>{
 if(!glyphs.length)return;const cols=Math.ceil(Math.sqrt(glyphs.length)),rows=Math.ceil(glyphs.length/cols),g=settings.gap;
 const c=document.createElement('canvas');c.width=cols*settings.w+(cols+1)*g;c.height=rows*settings.h+(rows+1)*g;
 const x=c.getContext('2d');if(!settings.transparent){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}
 glyphs.forEach((v,i)=>x.drawImage(v.canvas,g+(i%cols)*(settings.w+g),g+Math.floor(i/cols)*(settings.h+g)));
 downloadBlob(await canvasBlob(c),'glyphforge_spritesheet.png');
};
$('json').onclick=()=>{const data={font:settings.font,fontSize:settings.size,cellWidth:settings.w,cellHeight:settings.h,characters:glyphs.map((g,i)=>({index:i+1,character:g.ch,costumeName:g.name}))};downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'glyphforge_character_map.json')};
$('individual').onclick=async()=>{
 if(!glyphs.length)return;
 $('status').textContent='Подготовка отдельных PNG... Разреши загрузки, если браузер спросит.';
 for(let i=0;i<glyphs.length;i++){downloadBlob(await canvasBlob(glyphs[i].canvas),glyphs[i].name+'.png');await new Promise(r=>setTimeout(r,180))}
 $('status').textContent=`Запущено скачивание ${glyphs.length} PNG-файлов.`;
};

// Создание ZIP без внешних библиотек: файлы сохраняются без сжатия.
function crc32(bytes){
 let crc=0xffffffff;
 for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 return (crc^0xffffffff)>>>0;
}
function u16(v){return [v&255,(v>>>8)&255]}
function u32(v){return [v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]}
function concat(parts){
 const total=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(total);let off=0;
 for(const p of parts){out.set(p,off);off+=p.length}return out;
}
async function makeZip(files){
 const enc=new TextEncoder(),local=[],central=[];let offset=0;
 for(const file of files){
  const name=enc.encode(file.name),data=new Uint8Array(await file.blob.arrayBuffer()),crc=crc32(data);
  const header=new Uint8Array([
   ...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)
  ]);
  const localPart=concat([header,name,data]);local.push(localPart);
  const centralHeader=new Uint8Array([
   ...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),
   ...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)
  ]);
  central.push(concat([centralHeader,name]));offset+=localPart.length;
 }
 const centralBytes=concat(central),localBytes=concat(local);
 const end=new Uint8Array([
  ...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),
  ...u32(centralBytes.length),...u32(localBytes.length),...u16(0)
 ]);
 return new Blob([localBytes,centralBytes,end],{type:'application/zip'});
}
$('zip').onclick=async()=>{
 if(!glyphs.length)return;
 $('zip').disabled=true;$('status').textContent='Собираю ZIP-архив...';
 try{
  const files=[];
  for(let i=0;i<glyphs.length;i++){
   files.push({name:`symbols/${glyphs[i].name}.png`,blob:await canvasBlob(glyphs[i].canvas)});
  }
  const map={font:settings.font,fontSize:settings.size,cellWidth:settings.w,cellHeight:settings.h,characters:glyphs.map((g,i)=>({index:i+1,character:g.ch,costumeName:g.name,file:`symbols/${g.name}.png`}))};
  files.push({name:'character_map.json',blob:new Blob([JSON.stringify(map,null,2)],{type:'application/json'})});
  files.push({name:'README.txt',blob:new Blob(['GlyphForge — экспорт символов\\n\\nПапка symbols содержит отдельные PNG-файлы.\\ncharacter_map.json связывает символы с именами файлов и индексами.\\n'],{type:'text/plain;charset=utf-8'})});
  downloadBlob(await makeZip(files),'glyphforge_export.zip');
  $('status').textContent=`ZIP готов: ${glyphs.length} PNG + JSON-таблица + README.`;
 }catch(e){$('status').textContent='Не удалось создать ZIP: '+e.message}
 finally{$('zip').disabled=false}
};


const scriptSets={
ru:"АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя",
uk:"АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯабвґдеєжзиіїйклмнопрстуфхцчшщьюя",
en:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
de:"ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜẞabcdefghijklmnopqrstuvwxyzäöüß",
fr:"ABCDEFGHIJKLMNOPQRSTUVWXYZÀÂÆÇÉÈÊËÏÎÔŒÙÛÜŸabcdefghijklmnopqrstuvwxyzàâæçéèêëïîôœùûüÿ",
pl:"AĄBCĆDEĘFGHIJKLŁMNŃOÓPQRSŚTUVWXYZŹŻaąbcćdeęfghijklłmnńoópqrsśtuvwxyzźż",
el:"ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψω",
ar:"ابتثجحخدذرزسشصضطظعغفقكلمنهويءأإآؤئىة",he:"אבגדהוזחטיכךלמםנןסעפףצץקרשת",
ja:"あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽぁぃぅぇぉっゃゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポァィゥェォッャュョー",
zh:"的一是不了人我在有他这为之大来以个中上们到说国和地也子时道出而要于就下得可你年生自会那后能对着事其里所去行过家十用发天如然作方成者多日都三小军无同么经法当起与好看学进种将还分此心前面又定见只主没公从问力本",
ko:"가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후그느드르므브스으즈츠크트프흐기니디리미비시이지치키티피히"
};
const punct="0123456789 .,!?-:;()[]{}'\"…—_/\\@#$%&+*=<>|";
$('charSet').onchange=()=>{let k=$('charSet').value;if(k!=='custom')$('chars').value=uniqueChars((scriptSets[k]||'')+punct).join('')};
const uiText={
ru:{intro:"Генератор символов для Scratch и PenguinMod с поддержкой разных письменностей и собственных шрифтов.",ui:"Язык интерфейса",set:"Набор символов",chars:"Символы",extract:"Взять уникальные символы из текста ниже",defaults:"Вернуть полный набор",sample:"Текст для извлечения символов",font:"Шрифт",upload:"Загрузить собственный шрифт (TTF / OTF / ZIP)",size:"Размер шрифта (px)",width:"Ширина изображения (px)",height:"Высота изображения (px)",color:"Цвет символа",gap:"Отступ в спрайт-листе (px)",transparent:"Прозрачный фон",generate:"Сгенерировать символы",sheet:"Скачать общий спрайт-лист PNG",json:"Скачать таблицу символов JSON",individual:"Скачать все PNG по отдельности",zip:"Скачать всё одним ZIP",preview:"Предпросмотр",previewText:"Каждая карточка — отдельное изображение символа. Нажми на карточку, чтобы скачать только этот символ.",usage:"Как использовать в Scratch / PenguinMod",u1:"Сгенерируй символы и скачай отдельные PNG.",u2:"Импортируй PNG в костюмы одного спрайта. Имя костюма можно задать по таблице JSON.",u3:"В диалоговой системе находи номер символа в строке и переключай костюм на соответствующий.",note:"Важно: для отображения символа шрифт должен содержать соответствующий глиф. Японский набор включает хирагану и катакану, китайский — распространённые иероглифы, корейский — распространённые слоги. Арабский текст требует контекстного соединения букв, которое отдельные спрайты полностью не обеспечивают."},
uk:{intro:"Генератор символів для Scratch і PenguinMod із підтримкою різних систем письма та власних шрифтів.",ui:"Мова інтерфейсу",set:"Набір символів",chars:"Символи",extract:"Взяти унікальні символи з тексту нижче",defaults:"Повернути повний набір",sample:"Текст для отримання символів",font:"Шрифт",upload:"Завантажити власний шрифт (TTF / OTF / ZIP)",size:"Розмір шрифту (px)",width:"Ширина зображення (px)",height:"Висота зображення (px)",color:"Колір символу",gap:"Відступ у спрайт-листі (px)",transparent:"Прозорий фон",generate:"Згенерувати символи",sheet:"Завантажити спрайт-лист PNG",json:"Завантажити таблицю символів JSON",individual:"Завантажити всі PNG окремо",zip:"Завантажити все одним ZIP",preview:"Попередній перегляд",previewText:"Кожна картка — окреме зображення символу. Натисни на картку, щоб завантажити її.",usage:"Як використовувати у Scratch / PenguinMod",u1:"Згенеруй символи та завантаж окремі PNG.",u2:"Імпортуй PNG як костюми одного спрайта. Назви костюмів можна звірити з JSON.",u3:"У діалоговій системі знаходь індекс символу та перемикай костюм.",note:"Важливо: шрифт має містити потрібний гліф. Японський набір містить хірагану й катакану, китайський — поширені ієрогліфи, корейський — поширені склади. Арабський текст потребує контекстного з'єднання літер, яке окремі спрайти повністю не забезпечують."},
en:{intro:"A character generator for Scratch and PenguinMod with support for multiple writing systems and custom fonts.",ui:"Interface language",set:"Character set",chars:"Characters",extract:"Extract unique characters from the text below",defaults:"Restore default characters",sample:"Text to extract characters from",font:"Font",upload:"Upload custom font (TTF / OTF / ZIP)",size:"Font size (px)",width:"Image width (px)",height:"Image height (px)",color:"Character color",gap:"Spritesheet spacing (px)",transparent:"Transparent background",generate:"Generate characters",sheet:"Download spritesheet PNG",json:"Download character map JSON",individual:"Download all PNGs separately",zip:"Download everything as ZIP",preview:"Preview",previewText:"Each card is an individual character image. Click a card to download it.",usage:"Using with Scratch / PenguinMod",u1:"Generate the characters and download the individual PNGs.",u2:"Import the PNGs as costumes in one sprite. Match costume names using the JSON map.",u3:"In your dialogue system, find the character index and switch to its costume.",note:"Note: the selected font must contain the required glyph. Japanese includes Hiragana/Katakana, Chinese includes common characters, and Korean includes common syllables. Arabic requires contextual letter shaping that isolated sprites do not fully provide."}
};
function applyUiLanguage(){
 const d=uiText[$('uiLang').value];document.documentElement.lang=$('uiLang').value;
 $('intro').textContent=d.intro;
 const labels={uiLang:'ui',charSet:'set',chars:'chars',sample:'sample',font:'font',fontFiles:'upload',size:'size',cellW:'width',cellH:'height',color:'color',gap:'gap'};
 for(const [id,key] of Object.entries(labels)){const l=document.querySelector(`label[for="${id}"]`);if(l)l.textContent=d[key]}
 $('fromText').textContent=d.extract;$('defaults').textContent=d.defaults;$('generate').textContent=d.generate;$('sheet').textContent=d.sheet;$('json').textContent=d.json;$('individual').textContent=d.individual;$('zip').textContent=d.zip;
 $('transparent').parentElement.lastChild.textContent=' '+d.transparent;
 const panels=document.querySelectorAll('main .panel');panels[1].querySelector('b').textContent=d.preview;panels[1].querySelector('p').textContent=d.previewText;
 panels[2].querySelector('b').textContent=d.usage;const li=panels[2].querySelectorAll('li');[d.u1,d.u2,d.u3].forEach((v,i)=>li[i].textContent=v);panels[2].querySelector('p').textContent=d.note;
}
$('uiLang').onchange=applyUiLanguage;
let fontCounter=0;
async function addFont(file,label){
 const family='GlyphForge_'+(++fontCounter)+'_'+label.replace(/[^a-z0-9]/gi,'_'),url=URL.createObjectURL(file);
 try{const face=new FontFace(family,`url("${url}")`);await face.load();document.fonts.add(face);const opt=document.createElement('option');opt.value=family;opt.textContent=label;$('font').append(opt);$('font').value=family;$('fontStatus').textContent='Шрифт загружен: '+label}
 catch(err){URL.revokeObjectURL(url);$('fontStatus').textContent='Ошибка загрузки: '+label+' — '+err.message}
}
async function loadFontZip(file){
 const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer);let end=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65558);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw Error('Некорректный ZIP');
 let count=v.getUint16(end+10,true),p=v.getUint32(end+16,true),loaded=0;
 for(let i=0;i<count;i++){
  if(v.getUint32(p,true)!==0x02014b50)break;
  let method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
  let name=new TextDecoder().decode(b.slice(p+46,p+46+nl));p+=46+nl+el+cl;if(!/\.(ttf|otf)$/i.test(name))continue;
  let ln=v.getUint16(off+26,true),le=v.getUint16(off+28,true),data=b.slice(off+30+ln+le,off+30+ln+le+size);
  if(method===8){if(!('DecompressionStream'in window))throw Error('Браузер не поддерживает Deflate ZIP');data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
  else if(method!==0)continue;
  await addFont(new Blob([data]),name.split('/').pop());loaded++;
 }
 if(!loaded)throw Error('В ZIP не найдено TTF/OTF');
}
$('fontFiles').onchange=async e=>{for(const f of e.target.files){try{if(/\.zip$/i.test(f.name))await loadFontZip(f);else if(/\.(ttf|otf)$/i.test(f.name))await addFont(f,f.name)}catch(err){$('fontStatus').textContent=err.message}}e.target.value=''};

applyUiLanguage();
$('generate').click();
