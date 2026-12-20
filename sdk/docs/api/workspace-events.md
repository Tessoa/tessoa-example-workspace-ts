<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# workspace-events

Optional notifications. Page zero identifies a plugin-wide notification.
Identifiers cannot be used as file references unless documented as such.

## Functions

### notify

```
wit  notify: func(page: u64, sequence: u64, kind: string, ids: list<u64>, text: list<string>, data: list<u8>) -> result<_, string>
rust fn on_workspace_event(page: u64, event: WorkspaceEvent) -> Result<(), String>   (in impl Plugin; a page implements Page::workspace_event)
ts   tessoa.locations.onChanged(listener), tessoa.refs.onChanged(listener), tessoa.files.onFolderChanged(listener), or onFollowChanged, onOpenRequest and onOpenResult on the page
```

Kind selects the payload: location, follow, open, open-result or file.
Open arguments stay binary. Events of a closed page are discarded.
