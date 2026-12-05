# Security

## Report a problem

Please do not open a public issue for a security problem.

Report it in private through GitHub: open the
[Security tab](https://github.com/isatimur/floorplan-md/security/advisories/new)
and choose **Report a vulnerability**. Tell us what you found, how to reproduce it,
and which version you used.

You will get an answer within a week. We fix confirmed problems in a new release
and credit you in the advisory, if you want that.

## Scope

floorplan-md renders JSON into HTML. The engine escapes all text from the JSON.
An input file that injects HTML or script into the output is a security bug.
So is any way to make the CLI read or write files the user did not name.

## Supported versions

Only the latest release gets security fixes.
