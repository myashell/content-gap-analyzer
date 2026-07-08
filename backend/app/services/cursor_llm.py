from __future__ import annotations

import json
import logging
import os
import re
import time

import httpx

logger = logging.getLogger(__name__)

CURSOR_API_BASE = "https://api.cursor.com/v1"
TERMINAL_RUN_STATUSES = {"FINISHED", "ERROR", "CANCELLED", "EXPIRED"}


def parse_json_response(text: str) -> dict | list:
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


def _running_in_docker() -> bool:
    return os.path.exists("/.dockerenv")


def _cursor_headers(api_key: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }


def _try_cursor_rest(prompt: str, api_key: str, timeout: float = 120.0) -> str | None:
    payload = {
        "prompt": {"text": prompt},
        "model": {
            "id": "composer-2.5",
            "params": [{"id": "fast", "value": "true"}],
        },
    }

    with httpx.Client(timeout=httpx.Timeout(timeout, connect=20.0)) as client:
        response = client.post(
            f"{CURSOR_API_BASE}/agents",
            headers=_cursor_headers(api_key),
            json=payload,
        )
        if response.status_code >= 400:
            logger.warning("Cursor REST create failed: %s %s", response.status_code, response.text[:300])
            return None

        data = response.json()
        agent_id = data.get("agent", {}).get("id")
        run_id = data.get("run", {}).get("id") or data.get("agent", {}).get("latestRunId")
        if not agent_id or not run_id:
            logger.warning("Cursor REST create returned unexpected payload")
            return None

        deadline = time.time() + (timeout - 10)
        while time.time() < deadline:
            run_response = client.get(
                f"{CURSOR_API_BASE}/agents/{agent_id}/runs/{run_id}",
                headers=_cursor_headers(api_key),
            )
            if run_response.status_code >= 400:
                logger.warning("Cursor REST poll failed: %s", run_response.status_code)
                return None

            run_data = run_response.json()
            status = str(run_data.get("status", "")).upper()
            if status in TERMINAL_RUN_STATUSES:
                if status != "FINISHED":
                    logger.warning("Cursor REST run ended with status %s", status)
                    return None
                return run_data.get("result")

            time.sleep(2)

    logger.warning("Cursor REST run timed out")
    return None


def _try_cursor_sdk(prompt: str, api_key: str) -> str | None:
    try:
        from cursor_sdk import Agent, AgentOptions, CloudAgentOptions, CursorAgentError, LocalAgentOptions
    except ImportError:
        logger.warning("cursor-sdk not installed")
        return None

    if _running_in_docker():
        options = AgentOptions(
            api_key=api_key,
            model="composer-2.5",
            cloud=CloudAgentOptions(),
        )
    else:
        options = AgentOptions(
            api_key=api_key,
            model="composer-2.5",
            local=LocalAgentOptions(cwd=os.getcwd()),
        )

    try:
        result = Agent.prompt(prompt, options)
    except CursorAgentError as exc:
        logger.warning("Cursor SDK failed to start: %s", exc.message)
        return None

    if result.status == "error":
        logger.warning("Cursor SDK run failed: %s", result.id)
        return None

    return result.result


def complete_prompt(prompt: str, timeout: float = 120.0) -> str | None:
    api_key = os.environ.get("CURSOR_API_KEY", "").strip()
    if not api_key:
        return None

    rest_result = _try_cursor_rest(prompt, api_key, timeout=timeout)
    if rest_result:
        return rest_result

    return _try_cursor_sdk(prompt, api_key)
