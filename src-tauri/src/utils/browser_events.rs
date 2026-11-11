use std::time::Duration;

use chromiumoxide::{Page, cdp::browser_protocol::input::{DispatchKeyEventParams, DispatchKeyEventType}, keys};
use tokio::time::sleep;

use crate::state::KEY_PRESS;

pub async fn key_event(page: &Page, name: &str, down: bool) -> anyhow::Result<()> {
    let def = keys::get_key_definition(name)
        .ok_or_else(|| anyhow::anyhow!("unknown key: {name}"))?;

    let ty = match (down, def.text.is_some()) {
        (false, _) => DispatchKeyEventType::KeyUp,
        (true, true) => DispatchKeyEventType::KeyDown,     // produces text
        (true, false) => DispatchKeyEventType::RawKeyDown, // arrows, Shift, etc.
    };

    let mut b = DispatchKeyEventParams::builder()
        .r#type(ty)
        .key(def.key)
        .code(def.code)
        .windows_virtual_key_code(def.key_code)
        .native_virtual_key_code(def.key_code);

    if down {
        if let Some(text) = def.text {
            b = b.text(text);
        }
    }
    // if let Some(loc) = def.location {
    //     b = b.location(loc);
    // }

    page.execute(b.build().map_err(|e| anyhow::anyhow!(e))?).await?;
    Ok(())
}

pub async fn key_down(page: &Page, name: &str) {
    key_event(page, name, true).await.unwrap();
}

pub async fn key_up(page: &Page, name: &str) {
    key_event(page, name, false).await.unwrap();
}

pub async fn key_press(page: &Page, name: &str) {
    key_down(page, name).await;
    sleep(Duration::from_millis(KEY_PRESS)).await;
    key_up(page, name).await;
    sleep(Duration::from_millis(KEY_PRESS)).await;
}