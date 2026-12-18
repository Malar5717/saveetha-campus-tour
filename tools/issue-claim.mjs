export async function handleClaim(issues, repo, { issue, comment }) {
  const command = comment.body.trim();
  if (issue.pull_request || comment.user.type !== 'User') return;
  if (command !== '/claim' && command !== '/release') return;

  const user = comment.user.login;
  const target = { ...repo, issue_number: issue.number };
  const read = async () => (await issues.get(target)).data;
  const reply = body => issues.createComment({ ...target, body });
  const sameUser = owner => owner.login.toLowerCase() === user.toLowerCase();
  const owns = task => task.assignees.length === 1 && sameUser(task.assignees[0]);
  const conflict = 'Stop work. Ownership is unclear. Ask the maintainer to verify the assignment.';

  // Another queued comment may have changed the assignee since this event was created.
  const task = await read();
  if (task.state !== 'open') return reply('This task is closed. Do not start work.');
  if (task.assignees.length > 1) return reply(conflict);
  const change = { ...target, assignees: [user] };
  if (command === '/release') {
    if (!owns(task)) return reply('Only the current assignee can release this task.');
    await issues.removeAssignees(change);
    const after = await read();
    return reply(after.state === 'open' && !after.assignees.length
      ? 'Task released. Check the handoff notes before claiming it.' : conflict);
  }

  if (owns(task)) return reply('@' + user + ' already owns this task. Continue on the existing branch.');
  if (task.assignees.length) {
    return reply('Already assigned to @' + task.assignees[0].login + '. Please choose another task.');
  }
  await issues.addAssignees(change);
  const after = await read();
  if (after.state !== 'open' || !owns(after)) return reply(conflict);
  return reply('@' + user + ' claimed this task. You can start now. Please share your branch name here.');
}
