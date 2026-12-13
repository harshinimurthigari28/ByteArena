// A language definition. To add a language, create a file like this and register it in ./index.js.
// Contract:
//   id, label, monaco  -> identifiers shown in the UI / Monaco
//   starter            -> initial editor content
//   image              -> Docker image the code runs in
//   command({codeB64}) -> { env, argv }: env vars passed into the container and the command to run.
// Compiled languages (C++, Java, ...) need a compile step; see "Adding a language" in the README.
const BOOT =
  "import os,base64;exec(compile(base64.b64decode(os.environ.pop('CODE_B64')),'main.py','exec'),{'__name__':'__main__'})";

export default {
  id: 'python',
  label: 'Python 3.12',
  monaco: 'python',
  image: 'python:3.12-alpine',
  starter: '# Read input with input() or sys.stdin, print the answer.\n\n',
  command: ({ codeB64 }) => ({ env: { CODE_B64: codeB64 }, argv: ['python', '-I', '-c', BOOT] }),
};
