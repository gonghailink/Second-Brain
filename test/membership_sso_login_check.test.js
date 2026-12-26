'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSsoLoginPolicy,checkSsoLogin}=require('../scripts/membership_sso_login_check.js');
const H='b'.repeat(64);
function base(){return{userId:'u1',tier:'advanced',protocol:'oidc',domainVerified:true,domain:'example.com',email:'a@example.com',idpMetadataHash:H,loginMethod:'sso',ssoEnforced:true};}
test('ready logic only',()=>{const r=checkSsoLogin(base());assert.equal(r.decision,'sso_ready_logic_only');assert.equal(r.price,null);assert.equal(r.ssoDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('protocol whitelist',()=>{const i=base();i.protocol='ldap';assert.equal(checkSsoLogin(i).reason,'sso_protocol_not_whitelisted');});
test('unverified domain stops',()=>{const i=base();i.domainVerified=false;assert.equal(checkSsoLogin(i).reason,'sso_domain_not_verified');});
test('email mismatch stops',()=>{const i=base();i.email='a@other.com';assert.equal(checkSsoLogin(i).reason,'sso_email_domain_mismatch');});
test('metadata hash required',()=>{const i=base();i.idpMetadataHash='x';assert.equal(checkSsoLogin(i).reason,'sso_idp_metadata_hash_required');});
test('enforced password blocked',()=>{const i=base();i.loginMethod='password';assert.equal(checkSsoLogin(i).reason,'sso_enforced_password_login_blocked');});
test('saml allowed',()=>{const i=base();i.protocol='saml';assert.equal(checkSsoLogin(i).decision,'sso_ready_logic_only');});
test('domain required',()=>{const i=base();i.domain='无';assert.equal(checkSsoLogin(i).reason,'sso_domain_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSsoLogin(i).reason,'platform_reserved_escalate');});
test('policy bans unverified fallback',()=>{assert.equal(validateSsoLoginPolicy({unverifiedDomainAllowed:true}).ok,false);assert.equal(validateSsoLoginPolicy({passwordFallbackWhenEnforced:true}).ok,false);assert.equal(validateSsoLoginPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkSsoLogin(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('jit derived',()=>{const i=base();i.jitProvisioning=true;assert.equal(checkSsoLogin(i).derived.jitProvisioning,true);});
