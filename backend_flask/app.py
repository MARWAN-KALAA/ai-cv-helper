"""
AI CV Helper — Python Flask REST API Backend
Supports SQLite (local) and PostgreSQL (via DATABASE_URL), configurable AI provider
(Gemini default, OpenAI optional), PDF/DOCX extraction, and ReportLab A4 PDF generation.
"""

import io
import json
import os
import uuid
from datetime import datetime, timezone

from dotenv import load_dotenv
from docx import Document as DocxDocument
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from pypdf import PdfReader
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy import Column, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, scoped_session, sessionmaker
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024  # 5 MB upload cap

cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
CORS(app, resources={r"/api/*": {"origins": cors_origins}})

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///../data/aicvhelper_flask.db")
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = scoped_session(sessionmaker(bind=engine, autoflush=False, autocommit=False))
Base = declarative_base()


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True)
    email = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(String, nullable=False)


class CvDocumentModel(Base):
    __tablename__ = "cv_documents"
    id = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String, nullable=False)
    template_id = Column(String, nullable=False, default="modern-professional")
    accent_color = Column(String, nullable=False, default="#6366F1")
    font_family = Column(String, nullable=False, default="sans")
    font_size = Column(String, nullable=False, default="md")
    layout_mode = Column(String, nullable=False, default="two-column")
    section_order_json = Column(Text, nullable=False)
    data_json = Column(Text, nullable=False)
    completion_score = Column(Integer, nullable=False, default=0)
    created_at = Column(String, nullable=False)
    updated_at = Column(String, nullable=False)


class CoverLetterModel(Base):
    __tablename__ = "cover_letters"
    id = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    cv_id = Column(String, ForeignKey("cv_documents.id", ondelete="SET NULL"), nullable=True)
    title = Column(String, nullable=False)
    job_title = Column(String, nullable=False)
    company_name = Column(String, nullable=False)
    tone = Column(String, nullable=False, default="professional")
    job_description = Column(Text, nullable=False, default="")
    content = Column(Text, nullable=False)
    created_at = Column(String, nullable=False)
    updated_at = Column(String, nullable=False)


Base.metadata.create_all(bind=engine)


def call_ai(prompt: str, system_instruction: str) -> str:
    provider = os.getenv("AI_PROVIDER", "gemini").lower()
    if provider == "openai":
        from openai import OpenAI

        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured.")
        client = OpenAI(api_key=api_key)
        resp = client.chat.completions.create(
            model=os.getenv("AI_MODEL", "gpt-4o-mini"),
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": prompt},
            ],
        )
        return (resp.choices[0].message.content or "").strip()

    from google import genai

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise RuntimeError("GEMINI_API_KEY is not configured.")
    client = genai.Client(api_key=api_key)
    resp = client.models.generate_content(
        model=os.getenv("AI_MODEL", "gemini-4-hydrogen"),
        contents=prompt,
        config={"system_instruction": system_instruction},
    )
    return (resp.text or "").strip()


def extract_uploaded_text(file_storage) -> str:
    filename = (file_storage.filename or "").lower()
    raw = file_storage.read()
    if not raw:
        raise ValueError("Uploaded file is empty.")
    if filename.endswith(".pdf") and raw[:5] == b"%PDF-":
        reader = PdfReader(io.BytesIO(raw))
        text = "\n\n".join((page.extract_text() or "") for page in reader.pages).strip()
        if len(text) < 30:
            raise ValueError("PDF contains insufficient selectable text.")
        return text
    if filename.endswith(".docx") and raw[:4] == b"PK\x03\x04":
        doc = DocxDocument(io.BytesIO(raw))
        text = "\n".join(p.text for p in doc.paragraphs if p.text.strip()).strip()
        if len(text) < 30:
            raise ValueError("DOCX contains insufficient readable text.")
        return text
    raise ValueError("Unsupported file format. Please upload PDF or DOCX.")


@app.get("/api/health")
def health():
    return jsonify(
        {
            "ok": True,
            "backend": "flask",
            "aiProvider": os.getenv("AI_PROVIDER", "gemini"),
            "database": "postgresql" if DATABASE_URL.startswith("postgres") else "sqlite",
        }
    )


@app.post("/api/auth/register")
def register():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    name = (body.get("name") or "").strip()
    password = body.get("password") or ""
    if not name or "@" not in email or len(password) < 8:
        return jsonify({"error": "Valid name, email, and 8+ character password required."}), 400
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == email).first():
            return jsonify({"error": "Account already exists."}), 409
        user = User(
            id=f"usr_{uuid.uuid4()}",
            email=email,
            name=name,
            password_hash=generate_password_hash(password),
            created_at=utc_now(),
        )
        db.add(user)
        db.commit()
        return jsonify({"user": {"id": user.id, "email": user.email, "name": user.name}}), 201
    finally:
        db.close()


@app.post("/api/auth/login")
def login():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user or not check_password_hash(user.password_hash, password):
            return jsonify({"error": "Invalid email or password."}), 401
        return jsonify({"user": {"id": user.id, "email": user.email, "name": user.name}})
    finally:
        db.close()


@app.post("/api/ai/analyze-cv")
def analyze_cv():
    try:
        cv_text = (request.form.get("cvText") or "").strip()
        if "file" in request.files and request.files["file"].filename:
            cv_text = extract_uploaded_text(request.files["file"])
        if len(cv_text) < 40:
            return jsonify({"error": "Please upload a PDF/DOCX or provide CV text."}), 400
        system_rule = (
            "You are an expert CV reviewer. Never invent user experience. "
            "Provide structured strengths, weaknesses, grammar issues, and actionable recommendations."
        )
        analysis = call_ai(f"Analyze this CV:\n\n{cv_text[:15000]}", system_rule)
        return jsonify({"analysis": analysis})
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@app.get("/api/cvs/<cv_id>/pdf")
def export_cv_pdf(cv_id: str):
    db = SessionLocal()
    try:
        cv = db.query(CvDocumentModel).filter(CvDocumentModel.id == cv_id).first()
        if not cv:
            return jsonify({"error": "CV not found."}), 404
        data = json.loads(cv.data_json)
        personal = data.get("personal", {})

        buf = io.BytesIO()
        pdf = canvas.Canvas(buf, pagesize=A4)
        width, height = A4
        y = height - 56

        pdf.setFont("Helvetica-Bold", 20)
        pdf.drawString(48, y, personal.get("fullName") or cv.title)
        y -= 20
        pdf.setFont("Helvetica", 11)
        pdf.drawString(48, y, personal.get("headline") or "")
        y -= 28

        if data.get("summary"):
            pdf.setFont("Helvetica-Bold", 11)
            pdf.drawString(48, y, "PROFESSIONAL SUMMARY")
            y -= 16
            pdf.setFont("Helvetica", 10)
            for line in str(data["summary"]).splitlines():
                pdf.drawString(48, y, line[:100])
                y -= 14
                if y < 60:
                    pdf.showPage()
                    y = height - 56

        pdf.save()
        buf.seek(0)
        return send_file(buf, mimetype="application/pdf", as_attachment=True, download_name=f"{cv.title}.pdf")
    finally:
        db.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=os.getenv("FLASK_ENV") == "development")
