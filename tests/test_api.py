# -*- coding: utf-8 -*-
"""FastAPI 接口与静态页面测试（不调用真实大模型）。"""
import sqlite3
import unittest

from fastapi.testclient import TestClient

import agent
from app import app


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def _cleanup_thread(self, session_id: str) -> None:
        con = sqlite3.connect(str(agent.MEMORY_DB))
        try:
            con.execute("delete from checkpoints where thread_id=?", (session_id,))
            con.execute("delete from writes where thread_id=?", (session_id,))
            con.commit()
        finally:
            con.close()

    def test_health(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"status": "ok"})

    def test_index_page(self):
        r = self.client.get("/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("智售管家", r.text)
        self.assertIn("/api/chat", r.text)

    def test_static_badge_css(self):
        r = self.client.get("/ui/badge.css")
        self.assertEqual(r.status_code, 200)
        self.assertIn(".badge", r.text)

    def test_empty_message_returns_400(self):
        r = self.client.post("/api/chat", json={"message": "   "})
        self.assertEqual(r.status_code, 400)

    def test_chat_greeting(self):
        sid = "pytest-api-greeting"
        try:
            r = self.client.post("/api/chat", json={"message": "你好", "session_id": sid})
            self.assertEqual(r.status_code, 200)
            data = r.json()
            self.assertEqual(data["session_id"], sid)
            self.assertIn("亲", data["reply"])
        finally:
            self._cleanup_thread(sid)


if __name__ == "__main__":
    unittest.main()
