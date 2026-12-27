import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import nodemailer from "nodemailer";

process.env.CONTACT_EMAIL = "shop@example.com";
process.env.SMTP_USER = "shop@example.com";
const { POST } = await import("@/app/api/contact/route");
const { contactErrorMessage } = await import("@/lib/contact");

let mails;
let ip = 0;

beforeEach(() => {
  mails = [];
  mock.method(console, "error", () => {});
  mock.method(nodemailer, "createTransport", () => ({
    sendMail: async (mail) => mails.push(mail),
  }));
});

const input = {
  name: "<b>NAME</b>",
  email: "visitor@example.com",
  subject: "SUBJECT <i>",
  message: 'BODY <a href="https://example.com">link</a>\nsecond line',
  language: "ja",
};

const post = (changes = {}, from = `10.0.0.${++ip}`) =>
  POST(
    new Request("http://localhost/api/contact", {
      method: "POST",
      headers: { "x-forwarded-for": from },
      body: JSON.stringify({ ...input, ...changes }),
    }),
  );

test("メールアドレスの形を確認する", async () => {
  for (const email of [
    "not-an-email",
    "a@example.com b@example.com",
    "a@example.com,b@example.com",
    ["a@example.com"],
    `${"a".repeat(250)}@example.com`,
  ]) {
    assert.equal((await post({ email })).status, 400, JSON.stringify(email).slice(0, 60));
  }
  assert.equal(mails.length, 0);
});

test("文字列でない・空白だけ・長すぎる項目を受け付けない", async () => {
  for (const changes of [
    { name: { a: 1 } },
    { subject: ["x"] },
    { message: "   " },
    { name: "x".repeat(101) },
    { subject: "x".repeat(201) },
    { message: "x".repeat(10001) },
  ]) {
    assert.equal((await post(changes)).status, 400);
  }
  assert.equal(mails.length, 0);
});

test("自動返信は定型文にする", async () => {
  for (const language of ["ja", "en"]) {
    assert.equal((await post({ language })).status, 200);
    const reply = mails.findLast((m) => m.to === input.email);
    assert.doesNotMatch(
      reply.subject + reply.text + reply.html,
      /NAME|SUBJECT|BODY|second line/,
    );
  }
});

test("店への通知は HTML をエスケープする", async () => {
  await post();
  const notice = mails.find((m) => m.to === "shop@example.com");
  assert.doesNotMatch(notice.html, /<b>NAME|<i>|<a href/);
  assert.match(notice.html, /&lt;b&gt;NAME&lt;\/b&gt;/);
  assert.match(notice.html, /visitor@example\.com/);
  assert.match(notice.text, /<b>NAME<\/b>/);
});

test("送信の回数を制限する", async () => {
  const statuses = [];
  for (let i = 0; i < 8; i++) statuses.push((await post({}, "10.9.9.9")).status);
  assert.equal(statuses[0], 200);
  assert.equal(statuses.at(-1), 429);
  assert.equal(mails.length, statuses.filter((s) => s === 200).length * 2);
});

test("入力の誤りは送信の回数に数えない", async () => {
  for (let i = 0; i < 8; i++) {
    assert.equal((await post({ email: "typo" }, "10.8.8.8")).status, 400);
  }
  assert.equal((await post({}, "10.8.8.8")).status, 200);
});

test("画面には、入力の誤りと回数の上限をそれぞれの理由で出す", async () => {
  const messages = new Set();
  for (const language of ["ja", "en"]) {
    const invalid = await post({ language, email: "typo" });
    for (let i = 0; i < 5; i++) await post({}, `10.7.7.${language}`);
    const limited = await post({ language }, `10.7.7.${language}`);
    assert.deepEqual([invalid.status, limited.status], [400, 429]);
    for (const response of [invalid, limited]) {
      const message = contactErrorMessage(response.status, await response.json(), "もう一度");
      assert.notEqual(message, "もう一度");
      messages.add(message);
    }
  }
  assert.equal(messages.size, 4);
  assert.equal(contactErrorMessage(500, { error: "x" }, "もう一度"), "もう一度");
  assert.equal(contactErrorMessage(400, null, "もう一度"), "もう一度");
});
