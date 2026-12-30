"""RAG assistant. Build the index once with:  python rag.py"""
import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

BASE = Path(__file__).parent
load_dotenv(BASE / ".env")
DOCS = BASE / "documents"
INDEX = BASE / "rag_index"
CHAT_MODEL = os.getenv("CHAT_MODEL", "gemini-3.5-flash-lite")
EMBED_MODEL = os.getenv("EMBED_MODEL", "gemini-embedding-001")


def embeddings():
    return GoogleGenerativeAIEmbeddings(model=EMBED_MODEL)


def build_index():
    # 1. Load: one Document per PDF page, remembering file and page
    pages = []
    for pdf in sorted(DOCS.glob("*.pdf")):
        for number, page in enumerate(PdfReader(pdf).pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append(Document(page_content=text,
                                      metadata={"source": pdf.name, "page": number}))
        print("Loaded", pdf.name)

    # 2. Chunk: overlapping pieces, so ideas are not cut in half
    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
    chunks = splitter.split_documents(pages)

    # 3. Embed and store in FAISS
    FAISS.from_documents(chunks, embeddings()).save_local(str(INDEX))
    print("Saved", len(chunks), "chunks")


@lru_cache(maxsize=1)
def load_index():
    # Safe only because we created this index ourselves
    return FAISS.load_local(str(INDEX), embeddings(),
                            allow_dangerous_deserialization=True)


def answer(question: str):
    # 4. Retrieve the 4 closest chunks
    found = load_index().similarity_search(question, k=4)
    context = "\n\n".join(
        f"[{i}] {d.metadata['source']}, page {d.metadata['page']}\n{d.page_content}"
        for i, d in enumerate(found, start=1))

    # 5. Generate an answer from those chunks only
    prompt = (
        "You are an inventory assistant for a grocery supplier. Answer only from the "
        "sources below and cite them like [1]. If they do not contain the answer, say "
        "so. Do not invent sales figures.\n\n"
        f"Sources:\n{context}\n\nQuestion: {question}")
    reply = ChatGoogleGenerativeAI(model=CHAT_MODEL).invoke(prompt)

    return {"answer": reply.text,
            "sources": [{"id": i, "file": d.metadata["source"],
                         "page": d.metadata["page"],
                         "snippet": d.page_content[:250]}
                        for i, d in enumerate(found, start=1)]}


router = APIRouter()


@router.get("/ask")
def ask(question: str):
    if not question.strip():
        raise HTTPException(400, "Type a question")
    try:
        return answer(question)
    except Exception as error:
        print("RAG error:", error)
        raise HTTPException(503, "Assistant unavailable. Check the server terminal.")


if __name__ == "__main__":
    build_index()
