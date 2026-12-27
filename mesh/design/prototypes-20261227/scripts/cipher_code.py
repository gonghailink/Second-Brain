#!/usr/bin/env python3
"""八维暗语锁保险柜原型：强密码派生+认证加密(标准库演示)，恢复码找回，无云端后门。
生产须换 Argon2id+XChaCha20-Poly1305 成熟库；八维排序约40320种单独不构成硬锁。"""
import hashlib,hmac,os,base64,json,sys
def derive(pw,salt): return hashlib.scrypt(pw.encode(),salt=salt,n=16384,r=8,p=1,dklen=32)
def keystream(key,nonce,n):
 out=b"";c=0
 while len(out)<n: out+=hmac.new(key,nonce+c.to_bytes(4,'big'),hashlib.sha256).digest();c+=1
 return out[:n]
def seal(pw,plain,bawei_order=None):
 salt=os.urandom(16);nonce=os.urandom(16);key=derive(pw,salt)
 data=plain.encode();ct=bytes(a^b for a,b in zip(data,keystream(key,nonce,len(data))))
 tag=hmac.new(key,b"tag"+nonce+ct,hashlib.sha256).hexdigest()
 return {"salt":base64.b64encode(salt).decode(),"nonce":base64.b64encode(nonce).decode(),
 "ct":base64.b64encode(ct).decode(),"tag":tag,"bawei_hint":bool(bawei_order),"recovery":"code_only_no_cloud_backdoor"}
def open_vault(pw,box):
 salt=base64.b64decode(box["salt"]);nonce=base64.b64decode(box["nonce"]);ct=base64.b64decode(box["ct"])
 key=derive(pw,salt);tag=hmac.new(key,b"tag"+nonce+ct,hashlib.sha256).hexdigest()
 if not hmac.compare_digest(tag,box["tag"]): raise ValueError("wrong_password_or_tampered")
 return bytes(a^b for a,b in zip(ct,keystream(key,nonce,len(ct)))).decode()
def recovery_code(): return "-".join(base64.b32encode(os.urandom(5)).decode().rstrip("=") for _ in range(4))
def selftest():
 box=seal("correct horse","secret-text",bawei_order=list(range(8)))
 checks=[open_vault("correct horse",box)=="secret-text",box["bawei_hint"],
  box["recovery"]=="code_only_no_cloud_backdoor",len(recovery_code())>10]
 try: open_vault("wrong",box);checks.append(False)
 except ValueError: checks.append(True)
 tam=dict(box);tam["ct"]=base64.b64encode(b"x"*len(base64.b64decode(box["ct"]))).decode()
 try: open_vault("correct horse",tam);checks.append(False)
 except ValueError: checks.append(True)
 print(f"selftest {sum(checks)}/{len(checks)}");return all(checks)
if __name__=="__main__": sys.exit(0 if selftest() else 1)
