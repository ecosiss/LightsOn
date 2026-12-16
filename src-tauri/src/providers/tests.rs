use super::*;
use std::net::TcpListener;
fn text(b: &mut Vec<u8>, s: &str) {
    b.extend((s.len() as u16 + 1).to_le_bytes());
    b.extend(s.as_bytes());
    b.push(0)
}
fn fixture() -> Vec<u8> {
    let mut b = vec![0; 4];
    b.extend(6u32.to_le_bytes());
    for s in ["Mouse", "Vendor", "", "v1", "sensitive", "usb"] {
        text(&mut b, s)
    }
    b.extend([1, 0, 0, 0, 0, 0]);
    text(&mut b, "Direct");
    b.extend([0, 0, 0, 0, 32, 0, 0, 0]);
    b.extend([0; 42]);
    b.extend([1, 0]);
    text(&mut b, "Logo");
    b.extend([0; 12]);
    b.extend([1, 0, 0, 0, 0, 0, 1, 0]);
    text(&mut b, "LED");
    b.extend([0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    let size = b.len() as u32;
    b[..4].copy_from_slice(&size.to_le_bytes());
    b
}
#[test]
fn reject_truncated_and_redact_identifiers() {
    let b = fixture();
    let d = parse(&b).unwrap();
    assert!(d.direct);
    assert!(!serde_json::to_string(&d).unwrap().contains("sensitive"));
    for i in 4..b.len() {
        let mut bad = b[..i].to_vec();
        bad[..4].copy_from_slice(&(i as u32).to_le_bytes());
        assert!(parse(&bad).is_err())
    }
}
#[test]
fn sdk_roundtrip() {
    for stale in [true, false] {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = server.local_addr().unwrap();
        let t = std::thread::spawn(move || {
            let (mut socket, _) = server.accept().unwrap();
            socket
                .set_read_timeout(Some(Duration::from_secs(2)))
                .unwrap();
            for expected in [40, 50, 0, 1, 1100, 1050] {
                let mut h = [0; 16];
                if expected == 1100 && stale {
                    assert_eq!(socket.read(&mut h).unwrap(), 0);
                    break;
                }
                socket.read_exact(&mut h).unwrap();
                assert_eq!(&h[..4], b"ORGB");
                assert_eq!(number(&h[8..12]).unwrap(), expected);
                let mut body = vec![0; number(&h[12..]).unwrap() as usize];
                socket.read_exact(&mut body).unwrap();
                let reply = match expected {
                    40 => 6u32.to_le_bytes().to_vec(),
                    0 => 1u32.to_le_bytes().to_vec(),
                    1 => {
                        assert_eq!(body, VERSION);
                        fixture()
                    }
                    1050 => {
                        assert_eq!(body, [10, 0, 0, 0, 1, 0, 55, 88, 99, 0]);
                        break;
                    }
                    _ => continue,
                };
                h[12..].copy_from_slice(&(reply.len() as u32).to_le_bytes());
                socket.write_all(&h).unwrap();
                socket.write_all(&reply).unwrap();
            }
        });
        let id = if stale {
            "not-this-device".into()
        } else {
            parse(&fixture()).unwrap().id
        };
        let result = OpenRgb::connect(addr).unwrap().apply(&[Frame {
            id,
            colors: vec![[55, 88, 99]],
            effect: "Static".into(),
            ..Default::default()
        }]);
        assert_eq!(result.is_err(), stale);
        t.join().unwrap();
    }
}

#[test]
fn native_effect_respects_inverted_speed_and_payload_size() {
    let mut b = fixture();
    let idx = b.windows(6).position(|w| w == b"Direct").unwrap();
    b[idx..idx + 6].copy_from_slice(b"Wave\0\0");
    b[idx + 11] = 1;
    b[idx + 15] = 4;
    let d = parse(&b).unwrap();
    let packet = d.native[0].packet(&Frame {
        speed: 75,
        ..Default::default()
    });
    assert_eq!(number(&packet[..4]).unwrap() as usize, packet.len());
    let speed = 8 + d.native[0].fields + 32;
    assert_eq!(number(&packet[speed..speed + 4]).unwrap(), 1);
}

#[test]
fn direct_mode_switches_from_random_to_one_zone_color() {
    let mut bytes = fixture();
    let pos = bytes.windows(6).position(|s| s == b"Direct").unwrap() + 7;
    bytes[pos + 4] = 176; // random, per-LED and adjustable brightness
    bytes[pos + 20] = 4;
    bytes[pos + 44] = 3;
    let device = parse(&bytes).unwrap();
    assert!(device.native_dim);
    let m = &device.native[0];
    let packet = m.packet(&Frame {
        brightness: 50,
        ..Default::default()
    });
    let base = 8 + m.fields;
    assert_eq!(number(&packet[base + 36..base + 40]).unwrap(), 2);
    assert_eq!(number(&packet[base + 44..base + 48]).unwrap(), 1);
}
