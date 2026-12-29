"""Correctifs de calcul appliqués au code d'origine de l'application (index.html).

Appliqués par scripts/build.py à chaque régénération, ou à la main :
    python3 scripts/patches.py public/index.html

Chaque correctif remplace un morceau de code exact. Si le code d'origine change et
qu'un morceau n'est plus trouvé (ou plus unique), on s'arrête : il faut alors revoir
le correctif, plutôt que de publier des chiffres faux sans le savoir.
"""
import sys

# (description, ancien code, nouveau code, nombre d'occurrences attendu)
PATCHES = [
    # 1. « Déjà indemnisé » (tableau de bord) : additionnait le montant DEMANDÉ au
    #    transporteur (indT) et le reçu Coste Fermon, sans tenir compte de l'onglet
    #    Remboursements. On prend ce qui a été réellement reçu (comme le Balancier).
    ("Tableau de bord : indemnisé = montants réellement reçus",
     "I=a=>sum(a,'verse')+sum(a,'indT');",
     "I=a=>a.reduce((n,d)=>n+cpRec(d,'tr')+cpRec(d,'cf'),0);", 1),
    # 2. Même erreur dans les compteurs de l'onglet Sinistres.
    ("Sinistres : « déjà reçu » = montants réellement reçus",
     "[eur(sum(op,'verse')+sum(op,'indT')),'déjà versé, dossiers ouverts (Coste Fermon et transporteurs)']",
     "[eur(op.reduce((n,d)=>n+cpRec(d,'tr')+cpRec(d,'cf'),0)),'déjà reçu, dossiers ouverts (Coste Fermon et transporteurs)']", 1),
    # 3. Délai de traitement : ignorait les filtres du tableau de bord (D au lieu de L),
    #    et la médiane d'un nombre pair de dossiers prenait une seule valeur.
    ("Tableau de bord : délais calculés sur les dossiers filtrés",
     "const C=D.filter(isClos).map(dly).filter(x=>x!==null).sort((a,b)=>a-b),O=D.filter(d=>!isClos(d)).map(dly).filter(x=>x!==null)",
     "const C=L.filter(isClos).map(dly).filter(x=>x!==null).sort((a,b)=>a-b),O=L.filter(d=>!isClos(d)).map(dly).filter(x=>x!==null)", 1),
    ("Tableau de bord : vraie médiane",
     "[j(C.length?C[Math.floor(C.length/2)]:null),'délai médian, dossiers clos']",
     "[j(C.length?(C.length%2?C[(C.length-1)/2]:Math.round((C[C.length/2-1]+C[C.length/2])/2)):null),'délai médian, dossiers clos']", 1),
    # 4. Balancier : la marge n'est calculable que pour les dossiers dont on connaît la
    #    prime client ET la facture CF. Avant, les lignes et les totaux mélangeaient des
    #    primes partielles avec des factures complètes, et le Résultat d'un mois sans
    #    prime connue s'affichait « — » alors que le total le comptait (≈ 7 145 € absents
    #    des lignes). Helpers communs : marge sur les dossiers connus, résultat = somme
    #    des résultats des dossiers (identique au total).
    ("Balancier : fonctions communes marge connue / résultat",
     "const bFl=x=>x.fl.map(",
     "const bMgK=a=>{let mg=0,gk=0,n=0;a.forEach(x=>{if(x.pc!=null&&x.pf!=null){mg+=x.pc-x.pf;gk+=x.pc;n++}});return n?{mg:bR(mg),gk:bR(gk),n}:{mg:null,gk:0,n:0}},bRes=a=>bR(a.reduce((t,x)=>t-x.racP,0));const bFl=x=>x.fl.map(", 1),
    ("Balancier par mois : lignes",
     "sc=c==null?null:bR(cfd-c),mg=g==null||c==null?null:bR(g-c),net=bR(rc-rb),res=mg==null?null:bR(mg+net);if(g!=null)T.g+=g;",
     "sc=c==null?null:bR(cfd-c),_k=bMgK(M[m]||[]),mg=_k.mg,gk=_k.gk,net=bR(rc-rb),res=bRes(M[m]||[]);if(g!=null)T.g+=g;", 1),
    ("Balancier par mois : export",
     "BALX.push([bMo(m),s.n,g,c==null?null:-c,mg,mg!=null&&g?mg/g:null,",
     "BALX.push([bMo(m),s.n,g,c==null?null:-c,mg,mg!=null&&gk?mg/gk:null,", 1),
    ("Balancier par mois : marge %",
     "<td>${mg!=null&&g?bPct(mg/g):'—'}<br><span class=\"m\">CF = ${g?bPct(c/g):'—'}</span></td>",
     "<td>${mg!=null&&gk?bPct(mg/gk):'—'}<br><span class=\"m\">CF = ${g?bPct(c/g):'—'}</span></td>", 1),
    ("Balancier par mois : total marge",
     "</tbody><tfoot><tr><td><b>Total</b></td><td>${eS(bR(T.g))}</td><td>${eS(bR(-T.c))}</td><td>${eS(bR(T.g-T.c))}</td><td>${T.g?bPct((T.g-T.c)/T.g):'—'}</td>",
     "</tbody><tfoot><tr><td><b>Total</b></td><td>${eS(bR(T.g))}</td><td>${eS(bR(-T.c))}</td><td>${eS(bMgK(R).mg)}</td><td>${bMgK(R).gk?bPct(bMgK(R).mg/bMgK(R).gk):'—'}</td>", 1),
    ("Balancier annuel/global : lignes",
     "mg=g==null||c==null?null:bR(g-c),net=bR(s.rec-s.perte),res=mg==null?null:bR(mg+net)",
     "_k=bMgK(L),mg=_k.mg,gk=_k.gk,net=bR(s.rec-s.perte),res=bRes(L)", 1),
    ("Balancier annuel/global : marge %",
     "<td>${mg!=null&&g?bPct(mg/g):'—'}<br><span class=\"m\">CF ${g?bPct(c/g):'—'}</span></td>",
     "<td>${mg!=null&&gk?bPct(mg/gk):'—'}<br><span class=\"m\">CF ${g?bPct(c/g):'—'}</span></td>", 1),
    ("Balancier annuel : total marge",
     "`<tfoot><tr><td><b>Total</b></td><td>${eS(bR(T.g))}</td><td>${eS(bR(-T.c))}</td><td>${eS(bR(T.g-T.c))}</td><td>${T.g?bPct((T.g-T.c)/T.g):'—'}</td>",
     "`<tfoot><tr><td><b>Total</b></td><td>${eS(bR(T.g))}</td><td>${eS(bR(-T.c))}</td><td>${eS(bMgK(R).mg)}</td><td>${bMgK(R).gk?bPct(bMgK(R).mg/bMgK(R).gk):'—'}</td>", 1),
    ("Balancier par dossier : totaux marge et solde CF = somme des lignes",
     "<td>${eur(bR(T.g-T.c))}</td><td>${T.g?bPct((T.g-T.c)/T.g):'—'}</td><td>${eur(bR(-T.rb))}</td><td>${eur(bR(T.tr))}</td><td>${eur(bR(T.cf))}</td><td>${eur(bR(T.cf-T.c))}</td>",
     "<td>${eur(bMgK(L).mg||0)}</td><td>${bMgK(L).gk?bPct(bMgK(L).mg/bMgK(L).gk):'—'}</td><td>${eur(bR(-T.rb))}</td><td>${eur(bR(T.tr))}</td><td>${eur(bR(T.cf))}</td><td>${eur(bR(L.reduce((a,x)=>a+(f(x).sc||0),0)))}</td>", 1),
    # 5. Solde CF par dossier : « — » dès qu'il n'y a pas de facture CF, même si Coste
    #    Fermon a versé une indemnité (102,29 € absents du total par dossier).
    ("Balancier par dossier : solde CF même sans facture CF",
     "sc:c==null?null:bR(cf-c)}",
     "sc:c==null&&!cf?null:bR(cf-(c||0))}", 1),
    # 6. Libellés du Balancier global : ces montants sont des montants PRÉVUS ou reçus
    #    (le plus élevé des deux), pas seulement reçus.
    ("Balancier global : libellé recours",
     "bK('Reçu des transporteurs',eS(bR(T.tr)),'recours')",
     "bK('Recours transporteurs',eS(bR(T.tr)),'prévus ou reçus')", 1),
    ("Balancier global : libellé indemnités CF",
     "bK('Reçu de Coste Fermon',eS(bR(T.cf)),'indemnités')",
     "bK('Indemnités Coste Fermon',eS(bR(T.cf)),'prévues ou reçues')", 1),
    ("Balancier global : libellé remboursements",
     "bK('Remboursé (casse, perte)',eS(bR(-T.rb)),'clients + adhérents')",
     "bK('Remboursements (casse, perte)',eS(bR(-T.rb)),'clients + adhérents, prévus ou réglés')", 1),
    ("Balancier : formule du Résultat",
     "${bh('Résultat','marge + coût net')}",
     "${bh('Résultat','primes − facture CF + coût net')}", 3),
    ("Balancier : formule de la Marge",
     "${bh('Marge','prime client − CF')}",
     "${bh('Marge','prime − CF (primes connues)')}", None),
]


def apply(src: str) -> str:
    for desc, old, new, n in PATCHES:
        if new in src:
            continue  # déjà appliqué
        c = src.count(old)
        if c == 0 or (n is not None and c != n):
            sys.exit(f"Correctif « {desc} » : code attendu trouvé {c} fois (attendu {n}). À revoir.")
        src = src.replace(old, new)
    return src


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    p = sys.argv[1]
    s = open(p, encoding="utf-8").read()
    out = apply(s)
    open(p, "w", encoding="utf-8").write(out)
    print("OK" if out != s else "Déjà à jour")
