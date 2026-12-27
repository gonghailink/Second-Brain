#!/usr/bin/env python3
"""SQL注入堵死：只许参数化绑定+标识符白名单，字符串拼接一律拒。进化变异全堵才封死。"""
import re

ALLOWED_TABLES={"users","memberships","subscriptions","catalog","entitlements","grants","audit_log"}
ALLOWED_COLS={"id","user_id","tier","status","created_at","updated_at","name","price_cents","switch_id"}
OPS={"=","!=","<",">","<=",">=","IN","LIKE"}
INJECT=re.compile(r"(--|/\*|;|\bunion\b|\bselect\b|\bdrop\b|\binsert\b|\bupdate\b|\bdelete\b|\bor\s+1\s*=\s*1\b|'|\"|\\|\x00)",re.I)

def build_query(table, cols, where=None, order=None, limit=None, config=None):
    cfg=config or {}
    tables=cfg.get("tables",ALLOWED_TABLES); cols_allowed=cfg.get("cols",ALLOWED_COLS)
    if table not in tables: return {"ok":False,"reason":"table_not_whitelisted"}
    if not cols or any(c not in cols_allowed for c in cols): return {"ok":False,"reason":"col_not_whitelisted"}
    sql=f"SELECT {', '.join(cols)} FROM {table}"; params=[]
    if where:
        clauses=[]
        for col,op,val in where:
            if col not in cols_allowed: return {"ok":False,"reason":"where_col_not_whitelisted"}
            if op not in OPS: return {"ok":False,"reason":"op_not_allowed"}
            if op=="IN":
                if not isinstance(val,(list,tuple)) or not val: return {"ok":False,"reason":"in_needs_list"}
                clauses.append(f"{col} IN ({', '.join('?'*len(val))})"); params.extend(val)
            else:
                clauses.append(f"{col} {op} ?"); params.append(val)
        sql+=" WHERE "+" AND ".join(clauses)
    if order:
        col,dir_=order
        if col not in cols_allowed or dir_ not in ("ASC","DESC"): return {"ok":False,"reason":"order_not_whitelisted"}
        sql+=f" ORDER BY {col} {dir_}"
    if limit is not None:
        if not isinstance(limit,int) or limit<0 or limit>10000: return {"ok":False,"reason":"limit_invalid"}
        sql+=" LIMIT ?"; params.append(limit)
    return {"ok":True,"sql":sql,"params":params,"parameterized":True}

def reject_raw(sql):
    """裸SQL/拼接一律拒，值永不进SQL文本。"""
    if not isinstance(sql,str) or not sql.strip(): return {"ok":False,"reason":"empty"}
    return {"ok":False,"reason":"raw_sql_rejected_use_parameterized"}

def value_in_sql(sql, params):
    """校验参数值未被拼进SQL文本。"""
    for p in params:
        if isinstance(p,str) and len(p)>=3 and p in sql: return True
    return False

def evolve():
    attacks=[
        ("users; DROP TABLE users",["id"],None),
        ("users",["id; DROP"],None),
        ("users",["id"],[("id","=","1 OR 1=1")]),  # 值作参数绑定=安全
        ("users",["id"],[("id;--","=",1)]),
        ("users",["id"],[("id","=; DROP",1)]),
        ("secret_table",["id"],None),
        ("users",["password_hash"],None),
        ("users",["id"],[("id","IN","1,2")]),
    ]
    leaked=0; lessons=[]
    for t,c,w in attacks:
        r=build_query(t,c,w)
        if r["ok"] and value_in_sql(r["sql"],r["params"]): leaked+=1; lessons.append(t)
        if r["ok"] and INJECT.search(r["sql"].replace("?","")) and "OR 1" in r["sql"]: leaked+=1
    return {"sealed":leaked==0,"leaked":leaked,"lessons":lessons}

def selftest():
    n=0; ok=0
    def ck(c):
        nonlocal n,ok; n+=1; ok+=bool(c)
    r=build_query("users",["id","tier"],[("tier","=","free")]); ck(r["ok"] and r["params"]==["free"] and "free" not in r["sql"])
    ck(not build_query("users; DROP",["id"])["ok"])
    ck(not build_query("users",["password"])["ok"])
    ck(not build_query("secret",["id"])["ok"])
    r=build_query("users",["id"],[("id","=","1 OR 1=1 --")]); ck(r["ok"] and "OR" not in r["sql"] and r["params"][0].startswith("1 OR"))
    ck(not build_query("users",["id"],[("id","=; DROP",1)])["ok"])
    r=build_query("users",["id"],[("id","IN",[1,2,3])]); ck(r["ok"] and r["sql"].count("?")==3)
    ck(not build_query("users",["id"],[("id","IN","1,2")])["ok"])
    r=build_query("users",["id"],order=("created_at","DESC"),limit=10); ck(r["ok"] and r["params"]==[10])
    ck(not build_query("users",["id"],order=("id;DROP","ASC"))["ok"])
    ck(not build_query("users",["id"],limit=-1)["ok"])
    ck(not reject_raw("SELECT * FROM users WHERE id=1")["ok"])
    ck(not reject_raw("")["ok"])
    e=evolve(); ck(e["sealed"] and e["leaked"]==0)
    # config注入白名单不写死
    r=build_query("orders",["id"],config={"tables":{"orders"},"cols":{"id"}}); ck(r["ok"])
    print(f"{ok}/{n}"); return ok==n

if __name__=="__main__":
    raise SystemExit(0 if selftest() else 1)
