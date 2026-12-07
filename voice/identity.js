// Only display a public TeamSpeak UID. The existing private identity stays in
// the browser unless the player explicitly links it to the approved gateway.
export function existingVoiceIdentity(userId) {
  try { return localStorage.getItem('eh-voice-identity:'+userId) || null; }
  catch { return null; }
}
export async function existingVoiceUid(userId) {
  try {
    const value=existingVoiceIdentity(userId);
    if(!value)return null;
    const scalar=Uint8Array.from(atob(JSON.parse(value).key),c=>c.charCodeAt(0));
    if(scalar.length!==32)return null;
    const pkcs8=Uint8Array.of(0x30,0x41,0x02,0x01,0x00,0x30,0x13,0x06,0x07,0x2a,0x86,0x48,0xce,0x3d,0x02,0x01,0x06,0x08,0x2a,0x86,0x48,0xce,0x3d,0x03,0x01,0x07,0x04,0x27,0x30,0x25,0x02,0x01,0x01,0x04,0x20,...scalar);
    const privateKey=await crypto.subtle.importKey('pkcs8',pkcs8,{name:'ECDSA',namedCurve:'P-256'},true,['sign']);
    const jwk=await crypto.subtle.exportKey('jwk',privateKey);
    const integer=s=>{let b=Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));while(b.length>1&&b[0]===0)b.shift();if(b[0]&128)b.unshift(0);return [2,b.length,...b];};
    const body=[3,2,7,0,2,1,32,...integer(jwk.x),...integer(jwk.y)];
    const der=Uint8Array.of(0x30,body.length,...body);
    const encoded=btoa(String.fromCharCode(...der));
    const digest=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(encoded));
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
  }catch{return null;}
}
