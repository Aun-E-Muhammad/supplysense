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

BASE = Path(__file__).parent
load_dotenv(BASE / ".env")
DOCS = BASE / "knowledge"
INDEX = BASE / "rag_index"
CHAT_MODEL = os.getenv("CHAT_MODEL", "gemini-3.5-flash-lite")
EMBED_MODEL = os.getenv("EMBED_MODEL", "gemini-embedding-001")


def embeddings():
    return GoogleGenerativeAIEmbeddings(model=EMBED_MODEL)


def build_index():
    # 1. Load: one Document per note, remembering its file name
    pages = []
    for note in sorted(DOCS.glob("*.md")):
        pages.append(Document(page_content=note.read_text(encoding="utf-8"),
                              metadata={"source": note.name, "page": 1}))
        print("Loaded", note.name)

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


def answer(question: str, previous_question: str = "", previous_answer: str = ""):
    # 4. Retrieve the closest chunks. For a follow-up such as "how do I calculate it?",
    #    also search with the previous question so the topic is not lost
    index = load_index()
    found = index.similarity_search(question, k=3)
    if previous_question:
        found += index.similarity_search(f"{previous_question} {question}", k=3)
    found = list({d.page_content: d for d in found}.values())  # remove repeats

    context = "\n\n".join(
        f"[{i}] {d.metadata['source']}, page {d.metadata['page']}\n{d.page_content}"
        for i, d in enumerate(found, start=1))

    # 5. Generate an answer from those chunks only
    prompt = (
        "You are an inventory assistant for a grocery supplier. Answer only from the "
        "sources below and cite them like [1]. If they do not contain the answer, say "
        "so. Do not invent sales figures.\n\n"
        "The earlier exchange is only for understanding what the new question refers "
        "to; it is not a source.\n\n"
        f"Earlier question: {previous_question or 'none'}\n"
        f"Earlier answer: {previous_answer[:600] or 'none'}\n\n"
        f"Sources:\n{context}\n\nNew question: {question}")
    reply = ChatGoogleGenerativeAI(model=CHAT_MODEL).invoke(prompt)

    return {"answer": reply.text,
            "sources": [{"id": i, "file": d.metadata["source"],
                         "page": d.metadata["page"],
                         "snippet": d.page_content[:250]}
                        for i, d in enumerate(found, start=1)]}


router = APIRouter()


@router.get("/ask")
def ask(question: str, previous_question: str = "", previous_answer: str = ""):
    if not question.strip():
        raise HTTPException(400, "Type a question")
    try:
        return answer(question, previous_question, previous_answer)
    except Exception as error:
        print("RAG error:", error)
        raise HTTPException(503, "Assistant unavailable. Check the server terminal.")


if __name__ == "__main__":
    build_index()
