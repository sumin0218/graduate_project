"""새 시스템 적용 실험: 처음 보는 시스템의 장애를 몇 건 학습에 넣으면 장애 유형 판별이 회복되는가 (LLM 없음, 비용 0).

방법 (결과를 보기 전에 정함)
  - 한 시스템을 통째로 빼고, 나머지 두 시스템 + 빼 둔 시스템의 장애 k건으로 학습해 그 시스템의 나머지 장애로 시험한다.
  - k = 0, 5, 10, 15, 25, 50. k건은 장애 유형 5가지에서 고르게 뽑는다(유형당 k/5건).
  - k마다 표본을 다르게 10번 뽑아 평균한다. 세 시스템을 돌아가며 뺀다.
  - 입력은 정답 서비스와 주입 시각(판별 모델 자체의 성능). 판별 모델 설정은 본 실험과 같다(랜덤 포레스트 400그루).
  - 상한 참고: 그 시스템 장애까지 전부 쓰는 5겹 교차검증.
출력: results/classifier/new_system.json, new_system.md
실행: .venv/Scripts/python scripts/adapt_new_system.py
"""
import json
import sys
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
from rca_mas import classifier  # noqa: E402

KS = [0, 5, 10, 15, 25, 50]
DRAWS = 10
FAULTS = ["cpu", "mem", "disk", "delay", "loss"]
SYSTEMS = {"re1-ob": "Online Boutique", "re1-ss": "Sock Shop", "re1-tt": "Train Ticket"}


def fit_predict(X_train, y_train, X_test):
    rf = RandomForestClassifier(n_estimators=400, random_state=0, n_jobs=-1).fit(X_train, y_train)
    return rf.predict(X_test)


def scores(pred, truth):
    return {"all": float(np.mean(pred == truth)),
            **{f: float(np.mean(pred[truth == f] == f)) for f in FAULTS if (truth == f).any()}}


def main():
    table = classifier.feature_table()
    system = table["group"].astype(str).str.split(":").str[0].to_numpy()
    X = table.drop(columns=["fault", "group"]).fillna(0).to_numpy()
    y = table["fault"].astype(str).to_numpy()
    report = {"draws": DRAWS, "ks": KS, "systems": {}, "pooled": {}}

    pooled = {k: {"pred": [], "truth": []} for k in KS + ["all"]}
    for sys_id in SYSTEMS:
        target = np.where(system == sys_id)[0]
        others = np.where(system != sys_id)[0]
        res = {}
        for k in KS:
            runs = []
            for draw in range(DRAWS if k else 1):
                rng = np.random.default_rng(draw)
                picked = []
                for f in FAULTS:  # 유형별 k/5건
                    cand = target[y[target] == f]
                    picked += list(rng.choice(cand, size=min(k // len(FAULTS), len(cand)), replace=False))
                picked = np.array(picked, dtype=int)
                test = np.setdiff1d(target, picked)
                train = np.concatenate([others, picked])
                pred = fit_predict(X[train], y[train], X[test])
                runs.append(scores(pred, y[test]))
                pooled[k]["pred"] += list(pred)
                pooled[k]["truth"] += list(y[test])
            res[str(k)] = {m: round(float(np.mean([r[m] for r in runs if m in r])), 3) for m in ["all"] + FAULTS}
            res[str(k)]["sd_all"] = round(float(np.std([r["all"] for r in runs])), 3)
        # 상한: 그 시스템 장애까지 전부 쓰는 5겹 교차검증
        preds, truth = [], []
        for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(target, y[target]):
            train = np.concatenate([others, target[tr]])
            preds += list(fit_predict(X[train], y[train], X[target[te]]))
            truth += list(y[target[te]])
        res["all"] = {m: round(v, 3) for m, v in scores(np.array(preds), np.array(truth)).items()}
        pooled["all"]["pred"] += preds
        pooled["all"]["truth"] += truth
        report["systems"][sys_id] = {"n": int(len(target)), **res}
        print(sys_id, {k: res[str(k)]["all"] for k in KS}, "all:", res["all"]["all"])

    for k in KS + ["all"]:
        report["pooled"][str(k)] = {m: round(v, 3) for m, v in
                                    scores(np.array(pooled[k]["pred"]), np.array(pooled[k]["truth"])).items()}

    out = ROOT / "results" / "classifier"
    (out / "new_system.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = ["새 시스템 적용: 처음 보는 시스템의 장애 k건을 학습에 넣었을 때 장애 유형 정답률 (정답 서비스 · 시각 입력, 10회 평균)", "",
             "| 학습에 넣은 새 시스템 장애 | 전체 | CPU | 메모리 | 디스크 | 지연 | 패킷 손실 |", "|---|---|---|---|---|---|---|"]
    for k in KS + ["all"]:
        p = report["pooled"][str(k)]
        label = "전부 (5겹 교차검증, 상한)" if k == "all" else f"{k}건"
        lines.append(f"| {label} | {p['all']:.2f} | " + " | ".join(f"{p[f]:.2f}" for f in FAULTS) + " |")
    lines += ["", "| 시스템 | " + " | ".join(f"{k}건" for k in KS) + " | 전부 |", "|---|" + "---|" * (len(KS) + 1)]
    for sys_id, name in SYSTEMS.items():
        r = report["systems"][sys_id]
        lines.append(f"| {name} | " + " | ".join(f"{r[str(k)]['all']:.2f}" for k in KS) + f" | {r['all']['all']:.2f} |")
    (out / "new_system.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
