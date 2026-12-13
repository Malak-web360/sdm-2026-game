import { execFileSync } from 'node:child_process'
import { argv } from 'node:process'

export function valid(message, branch) {
  const issue = branch.match(/^[a-z]+\/(\d+)-[a-z0-9-]+$/)?.[1]
  const [subject, blank, ...body] = message.split('\n')
  return Boolean(issue && /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]+\))?!?: \S/.test(subject)
    && blank === '' && body.includes('Refs #' + issue))
}

if (argv[2] === '--check') {
  const [, , , base, head, branch] = argv
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trimEnd()
  for (const sha of git('rev-list','--no-merges',base+'..'+head).split('\n').filter(Boolean)) {
    if (!valid(git('show','-s','--format=%B',sha), branch))
      throw Error(sha + ' needs a conventional subject and a separate Refs #N matching ' + branch)
  }
}
