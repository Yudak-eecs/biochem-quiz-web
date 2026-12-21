#!/usr/bin/env python3
"""Unified data pipeline for biochem-quiz-web.

Merges:
  - content/bm114_study.json (50 BM114 real exam Qs + 138 unique slide PNG refs)
  - content/exam_guide.json (4 Prok/Euk tables, 3 cross tables, 40 traps, 60 Ch.1-6 mocks, 41 BM114 EN drills)
  - content/transcript_exam_guide.json (47 untested high-risk, 36 oral traps, 33 skips, 7 chapter summaries)
  - content/web_mock_part_ch7.json (9 BM114 Ch.7 EN upgrades + 20 Ch.7 mocks)
  - content/web_mock_part_hr13.json (20 high-risk mocks Ch.1-3)
  - content/web_mock_part_hr47.json (20 high-risk mocks Ch.4-7)

Outputs:
  - content/web_mock_bank.json
  - biochem-quiz-web/src/data/questions.json (170 questions)
  - biochem-quiz-web/src/data/study.json
  - biochem-quiz-web/src/data/slides.json (138 slides)
  - biochem-quiz-web/public/slides/chXX_pYYY.webp (compressed WebP, max 1280px wide)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from PIL import Image

WEB_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = WEB_ROOT.parent
CONTENT = WORKSPACE / "content"
DATA_OUT = WEB_ROOT / "src" / "data"
SLIDES_OUT = WEB_ROOT / "public" / "slides"

MAX_WIDTH = 1280
WEBP_QUALITY = 80


def parse_answer_letters(raw) -> list[str]:
    if isinstance(raw, list):
        letters = []
        for item in raw:
            m = re.findall(r"[A-E]", str(item).upper())
            letters.extend(m)
        return sorted(set(letters))
    return sorted(set(re.findall(r"[A-E]", str(raw).upper())))


def normalize_option(opt: str, idx: int) -> str:
    opt = opt.strip()
    if re.match(r"^\(?[A-E]\)?\s", opt, re.I):
        # Ensure consistent (A) prefix
        return re.sub(r"^\(?([A-E])\)?[\.\):]?\s*", lambda m: f"({m.group(1).upper()}) ", opt, count=1)
    return f"({chr(65 + idx)}) {opt}"


def chid_to_num(chid: str) -> int:
    m = re.search(r"(\d+)", str(chid))
    return int(m.group(1)) if m else 1


def load_json(path: Path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def build_all() -> None:
    bm_raw = load_json(CONTENT / "bm114_study.json")
    eg_raw = load_json(CONTENT / "exam_guide.json")
    tr_raw = load_json(CONTENT / "transcript_exam_guide.json")

    part_ch7 = load_json(CONTENT / "web_mock_part_ch7.json")
    part_hr13 = load_json(CONTENT / "web_mock_part_hr13.json")
    part_hr47 = load_json(CONTENT / "web_mock_part_hr47.json")

    # 1. Consolidate web_mock_bank.json
    web_mock_bank = {
        "bm114_en_upgrades": part_ch7["bm114_en_upgrades"],
        "mock_ch7": part_ch7["mock_ch7"],
        "high_risk_mocks": part_hr13["high_risk_mocks"] + part_hr47["high_risk_mocks"],
    }
    save_json(CONTENT / "web_mock_bank.json", web_mock_bank)

    # 2. Index existing BM114 EN upgrades from exam_guide.json part5_bm114_drill by bm114_q
    bm114_en_map: dict[str, dict] = {}
    for group in eg_raw["part5_bm114_drill"]:
        for q in group["questions"]:
            key = q["bm114_q"].strip()
            bm114_en_map[key] = {
                "type": "Multiple" if "multi" in q["type"].lower() else "Single",
                "stem": q["stem"].strip(),
                "options": [normalize_option(o, i) for i, o in enumerate(q["options"])],
                "answer": parse_answer_letters(q["answer"]),
                "explanation": q["explanation"].strip(),
                "ref": q.get("ref", ""),
            }

    # Add newly authored Ch.7 BM114 EN upgrades (9 items)
    for q in web_mock_bank["bm114_en_upgrades"]:
        key = q["bm114_q"].strip()
        if key in bm114_en_map:
            raise ValueError(f"Duplicate BM114 EN upgrade for {key}")
        bm114_en_map[key] = {
            "type": "Multiple" if "multi" in q["type"].lower() else "Single",
            "stem": q["stem"].strip(),
            "options": [normalize_option(o, i) for i, o in enumerate(q["options"])],
            "answer": parse_answer_letters(q["answer"]),
            "explanation": q["explanation"].strip(),
            "ref": q.get("ref", ""),
            "trap_pattern": q.get("trap_pattern", ""),
        }

    # 3. Build unified 170 questions list + collect 138 unique slides
    questions: list[dict] = []
    slides_map: dict[tuple[str, int], dict] = {}

    # 3a. 50 BM114 dual-track items
    for ch in bm_raw["chapters"]:
        chid = ch["chid"]
        ch_num = chid_to_num(chid)
        for q in ch["questions"]:
            q_id = q["q_id"].strip()
            en_var = bm114_en_map.get(q_id)
            if not en_var:
                raise ValueError(f"Missing EN upgrade for {q_id}")

            slide_refs = []
            for s in q.get("slides", []):
                s_chid = s["chid"]
                s_page = int(s["page"])
                s_ch_num = chid_to_num(s_chid)
                slide_refs.append(f"Ch.{s_ch_num} Slide {s_page}")
                key = (s_chid, s_page)
                if key not in slides_map:
                    slides_map[key] = {
                        "id": f"{s_chid}_p{s_page:03d}",
                        "chid": s_chid,
                        "chapterNum": s_ch_num,
                        "page": s_page,
                        "file": f"{s_chid}_p{s_page:03d}.webp",
                        "role": s.get("role", ""),
                        "caption": s.get("caption", f"Ch.{s_ch_num} Slide {s_page}"),
                        "notes": list(s.get("notes", [])),
                        "linkedQuestions": [q_id],
                    }
                else:
                    if q_id not in slides_map[key]["linkedQuestions"]:
                        slides_map[key]["linkedQuestions"].append(q_id)
                    for note in s.get("notes", []):
                        if note not in slides_map[key]["notes"]:
                            slides_map[key]["notes"].append(note)

            opt_analysis = q.get("option_analysis", [])
            zh_expl_parts = []
            if isinstance(opt_analysis, list):
                for item in opt_analysis:
                    if isinstance(item, str):
                        zh_expl_parts.append(item)
                    elif isinstance(item, dict):
                        lbl = item.get("label") or item.get("option") or ""
                        verd = item.get("verdict") or ""
                        rsn = item.get("reason") or item.get("text") or ""
                        zh_expl_parts.append(f"{lbl} {verd} {rsn}".strip())
            elif isinstance(opt_analysis, str):
                zh_expl_parts.append(opt_analysis)

            zh_var = {
                "type": "Single",
                "stem": q["stem_zh"].strip(),
                "options": [normalize_option(o, i) for i, o in enumerate(q["options_zh"])],
                "answer": parse_answer_letters(q["answer"]),
                "explanation": "\n".join(zh_expl_parts).strip(),
                "textbookDeepDive": q.get("textbook_deep_dive", []),
                "englishExamRadar": q.get("english_exam_radar", []),
            }

            slug = re.sub(r"[^a-z0-9]+", "_", q_id.lower()).strip("_")
            questions.append({
                "id": slug,
                "chapter": ch_num,
                "chid": chid,
                "source": "bm114",
                "bm114Q": q_id,
                "topicTag": q.get("topic_tag", ""),
                "trapPattern": en_var.get("trap_pattern", ""),
                "ref": en_var.get("ref") or (slide_refs[0] if slide_refs else ""),
                "slideRefs": slide_refs,
                # Default top-level fields reflect EN variant for uniform Exam/Wrongbook access
                "type": en_var["type"],
                "stem": en_var["stem"],
                "options": en_var["options"],
                "answer": en_var["answer"],
                "explanation": en_var["explanation"],
                "zhVariant": zh_var,
                "enVariant": {
                    "type": en_var["type"],
                    "stem": en_var["stem"],
                    "options": en_var["options"],
                    "answer": en_var["answer"],
                    "explanation": en_var["explanation"],
                },
            })

    # 3b. 60 Ch.1-6 mocks from exam_guide.json part4_questions
    for group in eg_raw["part4_questions"]:
        ch_num = chid_to_num(group["chapter"])
        chid = f"ch{ch_num:02d}"
        for idx, q in enumerate(group["questions"], 1):
            q_ref = q.get("ref", "")
            questions.append({
                "id": f"mock_{chid}_{idx:02d}",
                "chapter": ch_num,
                "chid": chid,
                "source": "mock_prof",
                "topicTag": group.get("chapter_title", ""),
                "ref": q_ref,
                "slideRefs": [q_ref] if q_ref else [],
                "type": "Multiple" if "multi" in q["type"].lower() else "Single",
                "stem": q["stem"].strip(),
                "options": [normalize_option(o, i) for i, o in enumerate(q["options"])],
                "answer": parse_answer_letters(q["answer"]),
                "explanation": q["explanation"].strip(),
            })

    # 3c. 20 Ch.7 mocks from web_mock_bank.json
    for q in web_mock_bank["mock_ch7"]:
        questions.append({
            "id": q["id"],
            "chapter": int(q["chapter"]),
            "chid": q["chid"],
            "source": "mock_prof",
            "topicTag": q.get("topic_tag", ""),
            "trapPattern": q.get("trap_pattern", ""),
            "ref": q.get("ref", ""),
            "slideRefs": [q["ref"]] if q.get("ref") else [],
            "type": "Multiple" if "multi" in q["type"].lower() else "Single",
            "stem": q["stem"].strip(),
            "options": [normalize_option(o, i) for i, o in enumerate(q["options"])],
            "answer": parse_answer_letters(q["answer"]),
            "explanation": q["explanation"].strip(),
        })

    # 3d. 40 High-risk untested mocks from web_mock_bank.json
    for q in web_mock_bank["high_risk_mocks"]:
        questions.append({
            "id": q["id"],
            "chapter": int(q["chapter"]),
            "chid": q["chid"],
            "source": "high_risk",
            "topicTag": q.get("topic_tag", ""),
            "trapPattern": q.get("trap_pattern", ""),
            "ref": q.get("ref", ""),
            "slideRefs": [q["ref"]] if q.get("ref") else [],
            "type": "Multiple" if "multi" in q["type"].lower() else "Single",
            "stem": q["stem"].strip(),
            "options": [normalize_option(o, i) for i, o in enumerate(q["options"])],
            "answer": parse_answer_letters(q["answer"]),
            "explanation": q["explanation"].strip(),
        })

    save_json(DATA_OUT / "questions.json", questions)

    # 4. Build study.json
    traps = []
    for t in eg_raw["part4_traps"]:
        traps.append({
            "id": f"exam_{t['id']}",
            "category": "exam_trap",
            "chapterLabel": str(t.get("ref", "")).split(" ")[0] if t.get("ref") else "考點",
            "falseStmt": str(t.get("false_stmt", "")).strip(),
            "correction": str(t.get("correction", "")).strip(),
            "ref": str(t.get("ref", "")).strip(),
        })
    for idx, row in enumerate(tr_raw["part0_oral_traps"], 1):
        traps.append({
            "id": f"oral_{idx}",
            "category": "oral_trap",
            "chapterLabel": str(row[0]).strip(),
            "ref": str(row[1]).strip(),
            "falseStmt": str(row[2]).strip(),
            "correction": str(row[3]).strip(),
        })

    untested_radar = [
        {
            "chapter": str(row[0]).strip(),
            "ref": str(row[1]).strip(),
            "content": str(row[2]).strip(),
            "tag": str(row[3]).strip() if len(row) > 3 else "",
        }
        for row in tr_raw["part0_untested_radar"]
    ]

    skip_items = [
        {
            "chapter": str(row[0]).strip(),
            "ref": str(row[1]).strip(),
            "content": str(row[2]).strip(),
            "reason": str(row[3]).strip() if len(row) > 3 else "",
        }
        for row in tr_raw["part0_skip_summary"]
    ]

    eg_ch_map = {c["chid"]: c for c in eg_raw["part2_chapters"]}
    chapters = []
    for tr_ch in tr_raw["chapters"]:
        chid = tr_ch["chid"]
        ch_num = chid_to_num(chid)
        eg_ch = eg_ch_map.get(chid)

        # Normalize topics from exam_guide part2_chapters if present
        topics = []
        if eg_ch:
            for t in eg_ch.get("topics", []):
                if isinstance(t, dict):
                    bullets = []
                    for key in ("bullets", "points", "bold_terms", "items"):
                        val = t.get(key)
                        if isinstance(val, list):
                            for b in val:
                                if isinstance(b, str):
                                    bullets.append(b)
                                elif isinstance(b, dict):
                                    bullets.append(" — ".join(str(x) for x in b.values() if x))
                    if not bullets and t.get("summary"):
                        bullets.append(str(t["summary"]))
                    topics.append({
                        "title": str(t.get("heading") or t.get("title") or t.get("name") or "主題"),
                        "bullets": bullets,
                    })

        # Normalize tier1_must_know from transcript_exam_guide
        tier1 = []
        for item in tr_ch.get("tier1_must_know", []):
            if isinstance(item, dict):
                tier1.append({
                    "ref": str(item.get("slide_ts") or item.get("ref") or item.get("slide_time") or "").strip(),
                    "title": str(item.get("topic_and_oral") or item.get("title") or item.get("topic") or "").strip(),
                    "detail": str(item.get("detail") or item.get("content") or item.get("note") or "").strip(),
                    "tag": str(item.get("status") or item.get("tag") or "").strip(),
                })
            elif isinstance(item, list) and len(item) >= 2:
                tier1.append({
                    "ref": str(item[0]),
                    "title": str(item[1]),
                    "detail": str(item[2]) if len(item) > 2 else "",
                    "tag": str(item[3]) if len(item) > 3 else "",
                })
            elif isinstance(item, str):
                tier1.append({"ref": "", "title": item, "detail": "", "tag": ""})

        must_know_raw = eg_ch.get("teacher_must_know", []) if eg_ch else []
        if isinstance(must_know_raw, str):
            must_know = [must_know_raw]
        else:
            must_know = [str(x) for x in must_know_raw]

        # If Ch.7 lacks eg_ch, populate teacherMustKnow from exam_intel_box
        intel_box = tr_ch.get("exam_intel_box", [])
        if isinstance(intel_box, str):
            intel_box = [intel_box]
        if not must_know and intel_box:
            must_know = [str(x) for x in intel_box]

        quick_table = None
        if eg_ch and isinstance(eg_ch.get("quick_table"), dict):
            qt = eg_ch["quick_table"]
            quick_table = {
                "title": qt.get("title", ""),
                "headers": [str(h) for h in qt.get("headers", [])],
                "rows": [[str(c) for c in r] for r in qt.get("rows", [])],
            }

        chapters.append({
            "chid": chid,
            "chapterNum": ch_num,
            "title": tr_ch.get("chapter_title") or (eg_ch.get("title") if eg_ch else f"Ch.{ch_num}"),
            "durationMin": tr_ch.get("duration_min"),
            "bm114Range": tr_ch.get("bm114_range", ""),
            "teacherMustKnow": must_know,
            "topics": topics,
            "quickTable": quick_table,
            "tier1MustKnow": tier1,
        })

    study_out = {
        "prokEukTables": eg_raw["part1_prok_euk"],
        "crossTables": eg_raw["part3_cross_tables"],
        "untestedRadar": untested_radar,
        "traps": traps,
        "skipItems": skip_items,
        "chapters": chapters,
    }
    save_json(DATA_OUT / "study.json", study_out)

    # 5. Compress 138 unique PNG slides → WebP
    SLIDES_OUT.mkdir(parents=True, exist_ok=True)
    slides_list = sorted(slides_map.values(), key=lambda s: (s["chapterNum"], s["page"]))
    converted = 0
    for s in slides_list:
        src = WORKSPACE / "build" / s["chid"] / "slides" / f"p{s['page']:03d}.png"
        dst = SLIDES_OUT / s["file"]
        if not src.exists():
            raise FileNotFoundError(f"Missing source slide PNG: {src}")
        if not dst.exists():
            with Image.open(src) as img:
                img = img.convert("RGB")
                if img.width > MAX_WIDTH:
                    new_h = int(img.height * (MAX_WIDTH / img.width))
                    img = img.resize((MAX_WIDTH, new_h), Image.Resampling.LANCZOS)
                img.save(dst, format="WEBP", quality=WEBP_QUALITY, method=4)
            converted += 1

    save_json(DATA_OUT / "slides.json", slides_list)
    print(f"Built {len(questions)} questions, {len(traps)} traps, {len(untested_radar)} radar items, {len(slides_list)} slides ({converted} newly converted).")


def verify() -> None:
    questions = load_json(DATA_OUT / "questions.json")
    study = load_json(DATA_OUT / "study.json")
    slides = load_json(DATA_OUT / "slides.json")

    assert len(questions) == 170, f"Expected 170 questions, got {len(questions)}"
    bm = [q for q in questions if q["source"] == "bm114"]
    mock = [q for q in questions if q["source"] == "mock_prof"]
    hr = [q for q in questions if q["source"] == "high_risk"]
    assert len(bm) == 50, f"Expected 50 BM114, got {len(bm)}"
    assert len(mock) == 80, f"Expected 80 mock_prof, got {len(mock)}"
    assert len(hr) == 40, f"Expected 40 high_risk, got {len(hr)}"

    ids = set()
    for q in questions:
        assert q["id"] not in ids, f"Duplicate ID: {q['id']}"
        ids.add(q["id"])
        assert q["chapter"] in range(1, 8), f"Bad chapter for {q['id']}"
        # Validate top-level variant
        opt_letters = {
            re.match(r"^\(([A-E])\)", o).group(1)
            for o in q["options"]
            if re.match(r"^\(([A-E])\)", o)
        }
        assert len(q["options"]) >= 4, f"Too few options on {q['id']}"
        assert len(q["answer"]) >= 1, f"Empty answer on {q['id']}"
        assert set(q["answer"]).issubset(opt_letters), f"Answer outside options on {q['id']}: {q['answer']} vs {opt_letters}"
        if q["type"] == "Single":
            assert len(q["answer"]) == 1, f"Single must have 1 answer: {q['id']}"
        else:
            assert len(q["answer"]) >= 2, f"Multiple must have >=2 answers: {q['id']}"

        if q["source"] == "bm114":
            assert q.get("zhVariant") and q.get("enVariant"), f"BM114 missing dual-track: {q['id']}"

    assert len(study["prokEukTables"]) == 4
    assert len(study["crossTables"]) == 3
    assert len(study["untestedRadar"]) == 47
    assert len(study["traps"]) == 76
    assert len(study["skipItems"]) == 33
    assert len(study["chapters"]) == 7

    assert len(slides) == 138, f"Expected 138 slides, got {len(slides)}"
    total_bytes = 0
    for s in slides:
        p = SLIDES_OUT / s["file"]
        assert p.exists(), f"Missing WebP slide: {p}"
        total_bytes += p.stat().st_size

    mb = total_bytes / (1024 * 1024)
    print(f"VERIFY OK: 170 Qs (50 BM114 dual-track + 80 mock + 40 high-risk), 7 chapters, 138 WebP slides ({mb:.2f} MB)")
    if mb > 25:
        print(f"WARNING: Slides total {mb:.2f} MB exceeds 25 MB budget!", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    build_all()
    if args.verify:
        verify()
