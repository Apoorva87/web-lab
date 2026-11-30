const mode=new URLSearchParams(location.search).get('view');
import(mode==='modeled'?'./app.js':'./photo.js');
