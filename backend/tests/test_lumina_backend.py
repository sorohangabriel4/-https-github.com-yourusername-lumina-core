"""
Backend API tests for LUMINA ∞ CORE
Tests: health check, status endpoints, chat (Claude integration), memory, history
"""
import pytest
import uuid
import time


class TestHealthAndStatus:
    """Health check and status endpoints"""

    def test_health_check(self, base_url, api_client):
        """Test GET /api/ returns Lumina signal message"""
        response = api_client.get(f"{base_url}/api/")
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "signal" in data
        assert "Lumina" in data["message"]
        print(f"✓ Health check passed: {data}")

    def test_create_status_check(self, base_url, api_client):
        """Test POST /api/status creates and persists status check"""
        payload = {"client_name": "TEST_pytest_client"}
        response = api_client.post(f"{base_url}/api/status", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        assert data["client_name"] == "TEST_pytest_client"
        assert "id" in data
        assert "timestamp" in data
        print(f"✓ Status check created: {data['id']}")

    def test_get_status_checks(self, base_url, api_client):
        """Test GET /api/status returns list of status checks"""
        response = api_client.get(f"{base_url}/api/status")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} status checks")


class TestLuminaChat:
    """Lumina chat endpoint - Claude Sonnet 4.5 integration"""

    def test_chat_with_claude_real_response(self, base_url, api_client):
        """Test POST /api/lumina/chat returns real Claude response (not mock)"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        payload = {
            "session_id": session_id,
            "message": "Hello Lumina, who are you?",
            "user_name": "Atlas",
            "memory": {},
            "history": []
        }
        
        response = api_client.post(f"{base_url}/api/lumina/chat", json=payload, timeout=30)
        assert response.status_code == 200
        
        data = response.json()
        assert "reply" in data
        assert "session_id" in data
        assert data["session_id"] == session_id
        
        # Verify it's a real response (not empty, not generic mock)
        reply = data["reply"]
        assert len(reply) > 10, "Reply too short, might be mock"
        assert reply.lower() != "ok", "Reply is generic mock"
        
        # Check for Lumina-like response characteristics
        assert any(word in reply.lower() for word in ["lumina", "i am", "presence", "signal", "quiet"]), \
            f"Response doesn't match Lumina identity: {reply}"
        
        print(f"✓ Claude response received: {reply[:100]}...")

    def test_chat_message_persistence(self, base_url, api_client):
        """Test POST /api/lumina/chat persists message in MongoDB"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        test_message = "Test persistence message"
        
        # Send message
        payload = {
            "session_id": session_id,
            "message": test_message,
            "user_name": "TestUser",
            "memory": {"mood": "testing"},
            "history": []
        }
        
        chat_response = api_client.post(f"{base_url}/api/lumina/chat", json=payload, timeout=30)
        assert chat_response.status_code == 200
        
        # Wait a moment for DB write
        time.sleep(0.5)
        
        # Verify persistence via GET /api/lumina/history/{session_id}
        history_response = api_client.get(f"{base_url}/api/lumina/history/{session_id}")
        assert history_response.status_code == 200
        
        history_data = history_response.json()
        assert "history" in history_data
        assert len(history_data["history"]) > 0
        
        # Find our message
        messages = history_data["history"]
        found = False
        for msg in messages:
            if msg.get("user_message") == test_message:
                found = True
                assert msg["session_id"] == session_id
                assert msg["user_name"] == "TestUser"
                assert "ai_reply" in msg
                assert "timestamp" in msg
                print(f"✓ Message persisted in MongoDB: {msg['id']}")
                break
        
        assert found, f"Message not found in history. History: {messages}"

    def test_chat_with_context(self, base_url, api_client):
        """Test chat with user_name and memory context"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        payload = {
            "session_id": session_id,
            "message": "I feel lost",
            "user_name": "Atlas",
            "memory": {"mood": "sad", "last_topic": "existence"},
            "history": [
                {"role": "user", "text": "Who am I?"},
                {"role": "ai", "text": "You are Atlas."}
            ]
        }
        
        response = api_client.post(f"{base_url}/api/lumina/chat", json=payload, timeout=30)
        assert response.status_code == 200
        
        data = response.json()
        assert "reply" in data
        assert len(data["reply"]) > 0
        print(f"✓ Chat with context successful: {data['reply'][:80]}...")


class TestLuminaMemory:
    """Memory system - write and read"""

    def test_write_and_read_memory(self, base_url, api_client):
        """Test POST /api/lumina/memory writes and GET reads correctly"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        
        # Write memory
        write_payload = {
            "session_id": session_id,
            "key": "user_name",
            "value": "Atlas"
        }
        write_response = api_client.post(f"{base_url}/api/lumina/memory", json=write_payload)
        assert write_response.status_code == 200
        assert write_response.json()["ok"] is True
        
        # Write another key
        write_payload2 = {
            "session_id": session_id,
            "key": "mood",
            "value": "searching"
        }
        write_response2 = api_client.post(f"{base_url}/api/lumina/memory", json=write_payload2)
        assert write_response2.status_code == 200
        
        # Wait for DB write
        time.sleep(0.3)
        
        # Read memory
        read_response = api_client.get(f"{base_url}/api/lumina/memory/{session_id}")
        assert read_response.status_code == 200
        
        memory_data = read_response.json()
        assert "memory" in memory_data
        assert memory_data["memory"]["user_name"] == "Atlas"
        assert memory_data["memory"]["mood"] == "searching"
        print(f"✓ Memory write/read successful: {memory_data['memory']}")

    def test_memory_update(self, base_url, api_client):
        """Test memory update (upsert) functionality"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        
        # Write initial value
        api_client.post(f"{base_url}/api/lumina/memory", json={
            "session_id": session_id,
            "key": "counter",
            "value": "1"
        })
        
        # Update same key
        api_client.post(f"{base_url}/api/lumina/memory", json={
            "session_id": session_id,
            "key": "counter",
            "value": "2"
        })
        
        time.sleep(0.3)
        
        # Read and verify updated value
        read_response = api_client.get(f"{base_url}/api/lumina/memory/{session_id}")
        memory_data = read_response.json()
        assert memory_data["memory"]["counter"] == "2"
        print(f"✓ Memory update successful")


class TestLuminaHistory:
    """Chat history retrieval"""

    def test_get_empty_history(self, base_url, api_client):
        """Test GET /api/lumina/history/{session_id} for new session"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        
        response = api_client.get(f"{base_url}/api/lumina/history/{session_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert "history" in data
        assert isinstance(data["history"], list)
        assert len(data["history"]) == 0
        print(f"✓ Empty history retrieved correctly")

    def test_get_history_after_chat(self, base_url, api_client):
        """Test history retrieval after sending messages"""
        session_id = f"TEST_session_{uuid.uuid4().hex[:8]}"
        
        # Send 2 messages
        for i in range(2):
            api_client.post(f"{base_url}/api/lumina/chat", json={
                "session_id": session_id,
                "message": f"Test message {i+1}",
                "user_name": "Tester",
                "memory": {},
                "history": []
            }, timeout=30)
            time.sleep(1)  # Wait between messages
        
        # Get history
        response = api_client.get(f"{base_url}/api/lumina/history/{session_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert len(data["history"]) == 2
        
        # Verify order (should be chronological)
        assert "Test message 1" in data["history"][0]["user_message"]
        assert "Test message 2" in data["history"][1]["user_message"]
        print(f"✓ History retrieved with {len(data['history'])} messages")
