//! Physical tokens shared with the scenario driver. Keep the key names in
//! sync with the desktop's bindable_keys! list and index.js. Never accept a
//! spelling that only works in a scenario.
pub(super) fn parse(token: &str) -> Option<(&str, u8)> {
    let mut parts = token.rsplit('+');
    let code = parts.next()?;
    if !matches!(
        code.as_bytes(),
        [b'K', b'e', b'y', b'A'..=b'Z'] | [b'D', b'i', b'g', b'i', b't', b'0'..=b'9'] | [b'F', b'1'..=b'9']
    ) && !matches!(
        code,
        "ArrowUp"
            | "ArrowDown"
            | "ArrowLeft"
            | "ArrowRight"
            | "Enter"
            | "Space"
            | "MediaPlayPause"
            | "Backspace"
            | "Delete"
            | "Insert"
            | "Home"
            | "End"
            | "PageUp"
            | "PageDown"
            | "Minus"
            | "Equal"
            | "BracketLeft"
            | "BracketRight"
            | "Backslash"
            | "Semicolon"
            | "Quote"
            | "Backquote"
            | "Comma"
            | "Period"
            | "Slash"
            | "F10"
            | "F12"
    ) {
        return None;
    }
    let mut mask = 0;
    for m in parts {
        let bit = match m {
            "Ctrl" => 1,
            "Shift" => 2,
            "Alt" => 4,
            "Super" => 8,
            _ => return None,
        };
        if mask & bit != 0 {
            return None;
        }
        mask |= bit;
    }
    (mask & 3 != 3).then_some((code, mask))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn physical_action_grammar() {
        for name in [
            "MediaPlayPause",
            "Ctrl+Alt+KeyZ",
            "Shift+ArrowRight",
            "Digit0",
            "F10",
            "F12",
            "Backslash",
            "Enter",
        ] {
            assert!(parse(name).is_some(), "{name}");
        }
        assert_eq!(parse("Alt+Ctrl+KeyZ"), parse("Ctrl+Alt+KeyZ"));
        for name in [
            "Escape",
            "Tab",
            "Ctrl+Shift+KeyA",
            "Shift+Shift+Space",
            "F11",
            "F13",
            "Spacebar",
            "ArrowRt",
            "Key1",
            "Digit11",
            "A",
            "NumpadEnter",
        ] {
            assert!(parse(name).is_none(), "{name}");
        }
    }
}
