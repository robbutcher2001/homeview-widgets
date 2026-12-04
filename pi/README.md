# Pi service (planned)

Reserved for the household-local package webhook/state service and, if adopted,
train/weather providers with a combined widget-state response. Nothing runs here
yet; this repository restructure does not deploy or add a backend dependency.

Store household settings, addresses and credentials outside the public repository.
Future Pi/server code has its own runtime; it must not be included in the
Scriptable source manifest. Pi deployment/update automation is a separate future task;
the widget's GitHub updater does not deploy server processes.
