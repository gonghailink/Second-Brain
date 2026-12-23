"""大脑文章栏目骨架 SOCK-02：接口/功能/权限，UI 后贴。"""
MEMBER={"team","admin","member"}
class BrainArticleSkeleton:
    def __init__(self, embedding_ok=False, d1_write_used=0, d1_write_cap=100000):
        self.articles={}; self.audit=[]; self.embedding_ok=embedding_ok
        self.d1_write_used=d1_write_used; self.d1_write_cap=d1_write_cap
    def _deny(self,actor,action,why):
        self.audit.append({"actor":actor,"action":action,"result":"DENIED","why":why})
        return {"ok":False,"error":why}
    def navigate(self,actor,tree=None):
        if actor not in MEMBER: return self._deny(actor,"navigate","PERMISSION_DENIED")
        self.audit.append({"actor":actor,"action":"navigate","result":"OK"})
        return {"ok":True,"tree":tree or [],"count":len(self.articles)}
    def read(self,actor,article_id):
        if actor not in MEMBER: return self._deny(actor,"read","PERMISSION_DENIED")
        a=self.articles.get(article_id)
        if not a: return self._deny(actor,"read","NOT_FOUND")
        self.audit.append({"actor":actor,"action":"read","result":"OK","id":article_id})
        return {"ok":True,"article":dict(a)}
    def write(self,actor,article_id,title,body,kind="handmade",verified=False,tags=None,align_main=None):
        # 脑写闸：成员/已验证/标签/embedding/D1预算/机器文走货架
        if actor not in MEMBER: return self._deny(actor,"write","PERMISSION_DENIED")
        if kind=="machine": return self._deny(actor,"write","MACHINE_ARTICLE_TO_SHELF_POINTER_ONLY")
        if not verified: return self._deny(actor,"write","UNVERIFIED_NOT_IN_BRAIN")
        if not tags: return self._deny(actor,"write","TAG_GATE")
        if not self.embedding_ok: return self._deny(actor,"write","EMBEDDING_DEGRADED_WRITE_BLOCKED")
        if self.d1_write_used>=self.d1_write_cap: return self._deny(actor,"write","D1_WRITE_BUDGET")
        edit_in_place=article_id in self.articles
        self.articles[article_id]={"id":article_id,"title":title,"body":body,"tags":list(tags),"align_main":align_main,"edit_in_place":edit_in_place}
        self.d1_write_used+=1
        self.audit.append({"actor":actor,"action":"write","result":"OK","id":article_id,"edit_in_place":edit_in_place})
        return {"ok":True,"id":article_id,"edit_in_place":edit_in_place,"readback_chars":len(body)}
    def retire(self,actor,article_id,merged_into=None):
        if actor not in MEMBER: return self._deny(actor,"retire","PERMISSION_DENIED")
        if not merged_into: return self._deny(actor,"retire","MERGE_TARGET_REQUIRED")
        if article_id not in self.articles: return self._deny(actor,"retire","NOT_FOUND")
        del self.articles[article_id]
        self.audit.append({"actor":actor,"action":"retire","result":"OK","id":article_id,"merged_into":merged_into})
        return {"ok":True,"retired":article_id,"merged_into":merged_into}
    def audit_log(self): return list(self.audit)
