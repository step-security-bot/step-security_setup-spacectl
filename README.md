[![StepSecurity Maintained Action](https://raw.githubusercontent.com/step-security/maintained-actions-assets/main/assets/maintained-action-banner.png)](https://docs.stepsecurity.io/actions/stepsecurity-maintained-actions)

# setup-spacectl

This is a simple GitHub Action to install [spacectl](https://github.com/spacelift-io/spacectl): a utility wrapping Spacelift's [GraphQL API](https://docs.spacelift.io/integrations/api) for easy programmatic access in command-line contexts - either in manual interactive mode (in your local shell), or in a predefined CI pipeline (GitHub Actions, CircleCI, Jenkins etc).

## ✨ Usage

Note that the action queries the GitHub API to list the available releases of `spacectl` so it needs a GitHub token. By default it uses `${{ github.token }}` but you can override it by setting the `github-token` input.

```yaml
steps:
  - name: Install spacectl
    uses: step-security/setup-spacectl@v2

  - name: Deploy infrastructure
    env:
      SPACELIFT_API_KEY_ENDPOINT: https://mycorp.app.spacelift.io
      SPACELIFT_API_KEY_ID: ${{ secrets.SPACELIFT_API_KEY_ID }}
      SPACELIFT_API_KEY_SECRET: ${{ secrets.SPACELIFT_API_KEY_SECRET }}
    run: spacectl stack deploy --id my-infra-stack
```

You can optionally provide a specific version:

```yaml
steps:
  - name: Install spacectl
    uses: step-security/setup-spacectl@v2
    with:
      version: v1.15.0
```

### Inputs

| Name           | Description                                                                                                   | Default               |
| -------------- | ------------------------------------------------------------------------------------------------------------- | --------------------- |
| `version`      | Which version of `spacectl` to install. If not specified, the latest version will be installed (recommended). | `latest`              |
| `github-token` | The GitHub token to use for querying the GitHub API. Mandatory when using GitHub Enterprise.                  | `${{ github.token }}` |

### Outputs

| Name      | Description                                   |
| --------- | --------------------------------------------- |
| `version` | The version of `spacectl` that was installed. |
