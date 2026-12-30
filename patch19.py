from pathlib import Path
from datetime import datetime
import shutil

html=Path('app/src/main/assets/index.html')
css=Path('app/src/main/assets/styles.css')
js=Path('app/src/main/assets/js/character-library.js')

h=html.read_text()
c=css.read_text()
j=js.read_text()

if 'clCharacterSearch' in h:
    raise SystemExit('Patch 19 already installed.')

# Find character card container using known source identifiers.
anchors=['id="clCharacterList"','id="clCharacterGrid"','id="clCharacters"']
found=None
for a in anchors:
    if a in h:
        found=a
        break

if not found:
    raise SystemExit('Character list container not found. No files changed.')

pos=h.index(found)
start=h.rfind('<',0,pos)

ui='''<div id="clCharacterSearchPanel" class="cl-character-search-panel">
 <input id="clCharacterSearch" type="search"
  placeholder="Search characters..." autocomplete="off">
 <select id="clCharacterFilter">
  <option value="all">All Characters</option>
  <option value="imported">Imported</option>
  <option value="builtin">Built-in</option>
 </select>
 <span id="clCharacterSearchCount" aria-live="polite"></span>
</div>
'''
h=h[:start]+ui+h[start:]

style='''
/* PATCH 19 - CHARACTER SEARCH AND FILTER */
.cl-character-search-panel{
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:8px;
 width:100%;
 box-sizing:border-box;
 margin:8px 0;
}
.cl-character-search-panel input,
.cl-character-search-panel select{
 flex:1 1 130px;
 min-width:0;
 min-height:39px;
 box-sizing:border-box;
 padding:8px 10px;
 border:1px solid rgba(140,160,210,.25);
 border-radius:9px;
 background:rgba(100,115,160,.1);
 color:inherit;
}
.cl-character-search-panel span{
 font-size:10px;
 opacity:.75;
}
@media(max-width:420px){
 .cl-character-search-panel input,
 .cl-character-search-panel select{flex-basis:100%}
}
'''

script='''
// PATCH 19 - CHARACTER SEARCH AND FILTER
function clFilterCharacterCards(){
 const search=document.getElementById('clCharacterSearch');
 const filter=document.getElementById('clCharacterFilter');
 const count=document.getElementById('clCharacterSearchCount');
 if(!search || !filter) return;

 const query=search.value.trim().toLowerCase();
 const mode=filter.value;
 let visible=0;
 const cards=document.querySelectorAll(
  '#clCharacterList > *,#clCharacterGrid > *,#clCharacters > *'
 );

 cards.forEach(card=>{
  const name=(card.textContent||'').toLowerCase();
  const imported=card.dataset.imported==='true' ||
   card.classList.contains('imported');
  const matchesName=!query || name.includes(query);
  const matchesType=mode==='all' ||
   (mode==='imported' && imported) ||
   (mode==='builtin' && !imported);
  const show=matchesName && matchesType;
  card.hidden=!show;
  if(show) visible++;
 });

 if(count) count.textContent=visible+' shown';
}

function clBindCharacterSearch(){
 const search=document.getElementById('clCharacterSearch');
 const filter=document.getElementById('clCharacterFilter');
 if(!search || !filter || search.dataset.bound==='true') return;
 search.dataset.bound='true';
 search.addEventListener('input',clFilterCharacterCards);
 filter.addEventListener('change',clFilterCharacterCards);
}
'''

# Bind only if bindUI has a normal opening brace.
needle='function bindUI(){'
if needle not in j:
    raise SystemExit('Normal bindUI function not found. No files changed.')

j=j.replace(needle,needle+'\n clBindCharacterSearch();\n',1)
j += '\n'+script

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch19_'+stamp))

html.write_text(h)
css.write_text(c+style)
js.write_text(j)

print('SUCCESS: Patch 19 installed.')
print('Backup:',stamp)
print('Character search and filter added.')
