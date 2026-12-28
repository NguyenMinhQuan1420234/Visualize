// Everything the course says aloud, section by section. The page reads these lines and build.mjs records the same ones.
import { EXAM, DOMAINS, TASKS, SKILLS } from "./syllabus.mjs";
import { LABS } from "./labs.mjs";

/** What each part of a lab's code does: [first line, last line, what to say]. */
export const CODE_NOTES = {
  "1.1": [
    [1, 3, "The first version invokes the worker directly and waits. If the worker is slow or down, the customer feels it."],
    [5, 10, "The second version sends the order to a queue. It answers 202, which means accepted, before any work is done."],
    [12, 13, "The worker asks for messages with long polling. It waits up to 20 seconds, so it makes fewer empty requests."]],
  "1.2": [
    [1, 5, "The first handler lets one error escape. Lambda then treats the whole batch as failed."],
    [7, 15, "The better handler catches each error and returns only the IDs of the messages that failed."],
    [16, 16, "That return value does nothing until you turn on ReportBatchItemFailures in the event source mapping."],
    [18, 26, "The queue hides a message for 180 seconds while it is processed. After five failed receives, the message moves to the dead-letter queue."]],
  "1.3": [
    [1, 4, "Here the partition key is the date. Every order today has the same key, so one partition takes all the writes."],
    [6, 8, "A random suffix from zero to nine turns one key into ten. To read the whole day, you query all ten."],
    [10, 13, "For capacity, round each item up. Writes count in steps of 1 KB, and strong reads in steps of 4 KB. An eventually consistent read costs half."],
    [15, 17, "Query goes straight to one key. Scan reads everything first and filters afterwards."]],
  "2.1": [
    [1, 6, "The assume-role command returns an access key ID, a secret key and a session token. Here they expire after one hour."],
    [8, 8, "Inside Lambda, ECS and EC2, the SDK does this for you. You never store a key."],
    [12, 14, "The first statement allows reading objects from the orders bucket."],
    [16, 19, "The second statement denies every S3 action on those objects when the request is not sent over TLS. It wins, whatever the first one says."]],
  "2.2": [
    [1, 3, "Encrypt sends the data itself to KMS. That works for a password, because it is under 4,096 bytes."],
    [5, 7, "GenerateDataKey returns one key in two forms: a readable copy to use now, and a locked copy to store."],
    [9, 13, "Encrypt the file on your own machine with the readable copy, then erase that copy from memory. Store the locked copy beside the file."],
    [15, 18, "Later, send only the locked key to KMS. With the readable key back, decrypt the file locally."]],
  "2.3": [
    [1, 4, "One Converse call sends the customer's question, and the tools the model may ask for."],
    [5, 9, "The guardrail travels with the same call. Its version is fixed, so its rules do not change without you."],
    [11, 13, "If the guardrail steps in, return a safe answer. If the model asks for the refund tool, ask a person first."],
    [15, 18, "A private endpoint keeps the traffic off the internet. The logs still hold the original prompt, so mask card numbers there too."]],
  "3.1": [
    [1, 4, "The tag latest is only a label, and it can be moved. Production may pull something you never tested."],
    [6, 10, "Make tags immutable, name each image after its commit, and deploy it by digest. The digest identifies the exact image."],
    [12, 13, "The table name comes from Parameter Store, under a separate path for each environment."],
    [15, 18, "API Gateway has the same idea: one API, a stage for each environment, and stage variables for plain settings. Never put secrets in them."]],
  "3.2": [
    [1, 3, "This run calls the real payment service ten times. If each call fails 3% of the time, about one run in four fails by chance."],
    [5, 10, "The mock integration makes API Gateway answer by itself. The tests now call an address with no backend behind it."],
    [12, 14, "SAM writes a realistic SQS event to a file, then runs your function with it on your own machine."],
    [16, 17, "CDK synth produces the template, so you can test the infrastructure before you deploy it."],
    [19, 21, "Keep a few real integration tests. Here they call the staging alias, on their own schedule."]],
  "3.3": [
    [7, 7, "AutoPublishAlias publishes a new version when the code changes and points the live alias at it. Callers use the alias."],
    [8, 10, "The deployment preference sends 10% of traffic to the new version, and the rest five minutes later."],
    [11, 14, "If this alarm rings, CodeDeploy rolls back. The PreTraffic hook runs a smoke test before any customer arrives."],
    [16, 29, "The alarm counts the errors of the new version only. The three dimensions at the end do that."]],
  "4.1": [
    [1, 5, "The code opens a subsegment around the payment call. The order ID is an annotation, so you can search for it. The body is metadata, so you cannot."],
    [7, 10, "This query reads the report lines that Lambda writes. The init duration appears only on a cold start, so counting it counts cold starts."],
    [12, 15, "This one lists the latest 20 errors, with their type and order ID."],
    [17, 19, "The last one counts how often DynamoDB refused a request, minute by minute."]],
  "4.2": [
    [1, 6, "The alarm adds up failed checkouts for each minute. A minute is bad when it has more than five."],
    [7, 8, "It rings when two of the last three minutes are bad."],
    [9, 9, "Then it sends a message to an SNS topic, which tells the team."],
    [11, 24, "This log line is also a metric. CloudWatch reads the block at the top and creates the failed checkouts metric from it. The order ID stays searchable in the log."]],
  "4.3": [
    [1, 3, "Multiply requests per second by seconds per request. At 200 requests a second, shorter requests take you from about 70 environments to 20."],
    [5, 7, "This sets the memory to 1,769 MB, which brings one full vCPU."],
    [9, 11, "Reserved concurrency sets aside 50 environments for this function. It is also the most the function can use."],
    [13, 16, "Provisioned concurrency keeps 20 environments ready on the live alias, so requests they serve skip the cold start."],
    [18, 20, "Create clients outside the handler. The next request in the same environment reuses the connection."]],
};

const nth = (list, n) => `${list} > li:nth-child(${n + 1})`;
export const feedback = ([, right, why]) => (right ? "Right. " : "Not this one. ") + why;
export const skillsOf = id => Object.entries(SKILLS).filter(([k]) => k.startsWith(id + "."));

/** A lab's sections. Each line is { text, on }, where `on` finds what to mark on the page while it is spoken. */
export function sectionsOf(lab) {
  return {
    problem: { title: "The problem", lines: [{ text: `${lab.title}.`, on: "#title" }, { text: lab.problem, on: "#problem" }] },
    challenge: { title: "Your turn", lines: [{ text: lab.challenge.prompt, on: "#challenge" }] },
    solved: { title: "Solved", lines: [{ text: lab.challenge.done, on: "#challenge" }] },
    idea: { title: "The idea", lines: [{ text: lab.idea, on: "#idea" }, { text: `What the model assumes: ${lab.assume}`, on: "#assumes" }] },
    code: { title: "The script", lines: CODE_NOTES[lab.id].map(([from, to, text]) => ({ text, on: `#code > li:nth-child(n+${from}):nth-child(-n+${to})` })) },
    traps: { title: "Where the exam catches people", lines: lab.traps.map((text, i) => ({ text, on: nth("#traps", i) })) },
    ...Object.fromEntries(lab.quiz.map((q, i) => [`quiz${i}`, { title: `Question ${i + 1}`, lines: [{ text: q.q, on: `[data-q="${i}"] legend` }, ...q.a.map(([text], k) => ({ text, on: `[data-q="${i}"] [data-k="${k}"]` }))] }])),
    skills: { title: "Skills in this task", lines: [{ text: `${TASKS[lab.id]}.`, on: "#task" }, ...skillsOf(lab.id).map(([, [name, note]], i) => ({ text: `${name}. ${note}`, on: nth("#skills", i) }))] },
    facts: { title: "Facts to remember", lines: lab.facts.map(([text], i) => ({ text, on: nth("#facts", i) })) },
  };
}

const list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
export const HOME = {
  intro: { title: "How this works", lines: [
    { text: "One small shop. Every task on the exam.", on: ".hero h1" },
    { text: "Each stop on this map breaks in a way the exam asks about. Open one, watch it fail, fix it, then read the code that does the same on AWS.", on: ".hero p" },
    { text: `The exam has ${EXAM.scored} scored questions and ${EXAM.unscored} that do not count. You need ${EXAM.pass} points out of 1,000 to pass.`, on: "#facts-exam" }] },
  domains: { title: "What to learn", lines: DOMAINS.map((d, i) => ({ text: `${d.name} is ${d.weight}% of the score. Its tasks are: ${list(LABS.filter(l => l.id[0] === d.id).map(l => TASKS[l.id].replace(/\.$/, "")))}.`, on: `#domains > section:nth-child(${i + 1})` })) },
};

/** Every sentence to record, by the file it is kept in. */
export function packs() {
  const texts = sections => Object.values(sections).flatMap(s => s.lines.map(l => l.text));
  return { home: [...new Set(texts(HOME))], ...Object.fromEntries(LABS.map(l => [l.id, [...new Set([...l.steps.map(s => s.say), ...texts(sectionsOf(l)), ...l.quiz.flatMap(q => q.a.map(feedback))])]])) };
}

/** How the narrator should say what the page writes. Subtitles keep the written form. */
const SPOKEN = [
  [/^ACM$/, "A. C. M."], [/^aws s3 cp\b/, "AWS S3 copy"], [/\baws\b/g, "AWS"],
  [/\b(s3|kms|sts):(?=\w)/gi, (_, a) => a.toUpperCase() + " "], [/\bvCPU\b/g, "virtual CPU"], [/\bMiB\b/g, "mebibyte"], [/([\d.,]+) KB\b(?= (items?|of)\b)?/g, (m, n, after) => `${n} kilobyte${n === "1" || after === "item" || after === "items" ? "" : "s"}`], [/(\d) MB\b/g, "$1 megabytes"], [/(\d) GB\b/g, "$1 gigabyte"], [/(\d) ms\b/g, "$1 milliseconds"],
  [/\bbuildspec\.yml\b/g, "build spec dot yammel"], [/\bappspec\.yml\b/g, "app spec dot yammel"], [/\btemplate\.yaml\b/g, "template dot yammel"], [/\.aws-sam\b/g, "dot AWS sam"], [/(^|\s)\.zip\b/g, "$1Zip"], [/(^|\s)\/prod\b/g, "$1slash prod"],
  [/\bp99\b/g, "p ninety-nine"], [/\bDynamoDB\b/g, "Dynamo D B"], [/\bSSE-KMS\b/g, "S S E K M S"], [/\bHalfAtATime\b/g, "Half at a time"], [/\bAllAtOnce\b/g, "All at once"],
  [/\b(Canary|Linear)(\d+)Percent(Every)?(\d+)(Minutes?)\b/g, (_, a, n, e, m, u) => `${a} ${n} percent${e ? " every" : ""} ${m} ${u.toLowerCase()}`],
  [/\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b/g, w => /^(CloudWatch|CloudFront|CloudFormation|CodeDeploy|CodeBuild|CodePipeline|CodeArtifact|GitHub|EventBridge|AppConfig|ElastiCache|PrivateLink)$/.test(w) ? w : w.replace(/([a-z])([A-Z])/g, "$1 $2")],
];
export const spoken = text => SPOKEN.reduce((t, [from, to]) => t.replace(from, to), text);
