import test from "node:test";
import assert from "node:assert/strict";
import { validateEitaaInitData } from "./auth.mjs";

const TEST_APP_TOKEN = "hamyarak-eitaa-test-token-not-a-secret";
const FIXTURE = "auth_date=2000000000&chat_type=private&device_id=test-device-001&user=%7B%22id%22%3A1234567890123%2C%22first_name%22%3A%22Test%22%2C%22last_name%22%3A%22User%22%2C%22language_code%22%3A%22fa%22%7D&hash=58a16035e4ee203b07df276d2e44e204aa28410fd4e5b21d5552a953913d1980";


test("accepts the official Eitaa documentation signature example", async () => {
  const officialToken = "5768337691:AAGDAe6rjxu1cUgxK4BizYi--Utc3J9v5AU";
  const officialInitData = new URLSearchParams({
    auth_date: "1709144340",
    chat_instance: "-3788475317572404878",
    chat_type: "private",
    device_id: "5d41402abc4b2a76b9719d911017c592",
    user: JSON.stringify({
      id: 279058397,
      first_name: "مهدی",
      last_name: "هاشمی",
      language_code: "fa",
      allows_write_to_pm: true,
    }),
    hash: "c3bb1efcada7b75eec382110554ab07e57622e982a72cac38ba3e64f51d40bb9",
  }).toString();

  const result = await validateEitaaInitData(officialInitData, officialToken, 1709144340);
  assert.equal(result.valid, true);
  assert.equal(result.user.id, 279058397);
  assert.equal(result.user.first_name, "مهدی");
});
\ntest("accepts a correctly signed, fresh Eitaa initData fixture", async () => {
  const result = await validateEitaaInitData(FIXTURE, TEST_APP_TOKEN, 2000000000);
  assert.equal(result.valid, true);
  assert.equal(result.user.id, 1234567890123);
  assert.equal(result.user.first_name, "Test");
});

test("rejects tampered user data", async () => {
  const tampered = FIXTURE.replace("first_name%22%3A%22Test", "first_name%22%3A%22Evil");
  const result = await validateEitaaInitData(tampered, TEST_APP_TOKEN, 2000000000);
  assert.equal(result.valid, false);
  assert.equal(result.reason, "hash_mismatch");
});

test("rejects expired initData", async () => {
  const result = await validateEitaaInitData(FIXTURE, TEST_APP_TOKEN, 2000000000 + 3601);
  assert.equal(result.valid, false);
  assert.equal(result.reason, "expired_init_data");
});

test("rejects future-dated initData beyond clock tolerance", async () => {
  const result = await validateEitaaInitData(FIXTURE, TEST_APP_TOKEN, 1999999969);
  assert.equal(result.valid, false);
  assert.equal(result.reason, "expired_init_data");
});

test("rejects missing app token", async () => {
  const result = await validateEitaaInitData(FIXTURE, "", 2000000000);
  assert.equal(result.valid, false);
  assert.equal(result.reason, "not_configured");
});
