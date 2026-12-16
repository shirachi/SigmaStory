import {loadJade} from './render/jade';
async function boot(){
  try{await loadJade();}
  catch(e){console.warn('Preview unavailable, loading classic artwork',e);}
  if(location.search==='?gallery')await import('./render/jadeGallery');
  else await import('./main');
}
void boot();
