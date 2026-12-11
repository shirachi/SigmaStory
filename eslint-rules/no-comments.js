const TOOL_DIRECTIVE = /^\s*(@ts-expect-error|eslint-disable(-next-line|-line)?|@vite-ignore)(?=\s|$)/;

export function isToolDirective(commentText) {
  return TOOL_DIRECTIVE.test(commentText);
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'Bans every comment except compiler and tool directives.' },
    schema: [],
    messages: {
      banned: [
        'Code comments are banned in src/.',
        '      Why: a comment goes stale when the code changes and nothing tests it, so the next agent trusts something false.',
        '      Fix: delete it. If the code is unclear without it, put the meaning in a name: turn a magic number into a constant (PLAZA_RADIUS) or a tricky step into a small function (isInsideAimCone). Put the reason behind a rule in a test name or the commit message.',
      ].join('\n'),
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (!isToolDirective(comment.value)) context.report({ loc: comment.loc, messageId: 'banned' });
        }
      },
    };
  },
};
