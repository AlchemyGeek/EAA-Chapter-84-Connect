"""Signed-in integration check: python3 src/test/allOfficersAudience.py."""
import asyncio
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        requests = []
        errors = []
        page.on("request", lambda request: requests.append(request)
                if "/rest/v1/" in request.url else None)
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.goto("http://localhost:8080/email-lists", wait_until="networkidle")
        await page.get_by_role("heading", name="Email List Builder").wait_for()
        await page.get_by_role("combobox").click()
        await page.get_by_role("option", name="All officers", exact=True).click()
        await page.wait_for_function("document.querySelector('#email-list')?.value.length > 0")
        await page.wait_for_load_state("networkidle")

        request = next(request for request in requests
                       if "/rpc/officer_email_audience" in request.url)
        headers = await request.all_headers()
        api_headers = {key: headers[key] for key in ("apikey", "authorization")}
        parts = urlsplit(request.url)
        base = f"{parts.scheme}://{parts.netloc}/rest/v1"

        async def get(path):
            response = await context.request.get(base + path, headers=api_headers)
            assert response.ok, f"Read failed: {response.status}"
            return await response.json()

        leaders = await get("/chapter_leadership?select=key_id")
        roster = await get("/roster_members?select=key_id,email")
        leader_ids = {leader["key_id"] for leader in leaders}
        officers = [member for member in roster if member["key_id"] in leader_ids]
        expected = {member["email"].strip().lower() for member in officers
                    if member["email"] and member["email"].strip()}
        expected_missing = sum(not member["email"] or not member["email"].strip()
                               for member in officers)

        actual = (await page.get_by_label("Email addresses", exact=True).input_value()).split("; ")
        assert set(actual) == expected, "Must include all chapter officers regardless of dues status"
        assert len(actual) == len(set(actual)), "Multiple leadership roles must not duplicate recipients"
        await page.get_by_text(f"{len(expected)} recipients", exact=True).wait_for()
        response = await context.request.post(
            base + "/rpc/officer_email_audience_missing_count",
            headers=api_headers, data={"_audience": "all_officers"})
        assert response.ok and await response.json() == expected_missing, "Missing count must use the officer cohort"

        await page.get_by_role("tab", name="Comma", exact=True).click()
        assert await page.get_by_label("Email addresses", exact=True).input_value() == ", ".join(actual)
        screenshot = Path("/tmp/browser/all-officers.png")
        screenshot.parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=str(screenshot))
        assert not errors, "Page must have no runtime errors"
        print(f"PASS: all {len(expected)} officer recipients; no duplicates; {expected_missing} missing addresses; comma format; no runtime errors")
        await browser.close()


asyncio.run(main())