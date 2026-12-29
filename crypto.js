/* Local-only invite cryptography. The high-entropy code is the decryption secret. */
(() => {
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const prefix = 'alice9-invite-v1:';
  const normalize = code => String(code || '').toUpperCase().replace(/[\s-]/g, '');
  const format = code => normalize(code).match(/.{1,4}/g)?.join('-') || '';
  const isValidCode = code => /^[A-Z0-9]{16}$/.test(normalize(code));
  const digest = async (domain, code) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(prefix + domain + ':' + normalize(code))));
  const hash = async code => [...await digest('lookup',code)].map(b=>b.toString(16).padStart(2,'0')).join('');
  const key = async code => crypto.subtle.importKey('raw',await digest('encryption',code),'AES-GCM',false,['encrypt','decrypt']);
  const to64 = bytes => btoa(String.fromCharCode(...bytes));
  const from64 = value => Uint8Array.from(atob(value), c=>c.charCodeAt(0));
  async function encrypt(code,payload){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(code),encoder.encode(JSON.stringify(payload)));
    return {id:await hash(code),iv:to64(iv),ciphertext:to64(new Uint8Array(encrypted))};
  }
  async function decrypt(code,record){
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(record.iv)},await key(code),from64(record.ciphertext));
    return JSON.parse(decoder.decode(plain));
  }
  async function decryptPortrait(code,record){
    if(!record||record.version!==1)throw new Error('Foto indisponível');
    const photoKey=await crypto.subtle.importKey('raw',await digest('portrait',code),'AES-GCM',false,['decrypt']);
    return await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(record.iv)},photoKey,from64(record.ciphertext));
  }
  function generate(){
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return format([...bytes].map(n=>alphabet[n&31]).join(''));
  }
  window.AliceCrypto={normalize,format,isValidCode,hash,encrypt,decrypt,decryptPortrait,generate};
})();
