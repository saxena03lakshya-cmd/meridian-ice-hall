# HyperApi workflow

After each requested code change, verify the affected behavior and commit the
change before starting the next task. Push the verified commit to the
configured GitHub upstream when authenticated. If publishing is blocked,
report the local commit and the blocker.

Keep credentials, private configuration, dependency directories, and generated
build output out of the public repository.
