# HSGQ-G04R read-only identity validation

## Current device record

- Model: HSGQ-G04R
- Firmware: IGD_V1.0.18C_Rel
- The previously supplied "sysObjectID" was an HSGQ cloud web-console URL, not a numeric SNMP sysObjectID.

## Safe identity check

Standard numeric SNMP scalar OIDs:
- `1.3.6.1.2.1.1.2.0` — sysObjectID.0
- `1.3.6.1.2.1.1.1.0` — sysDescr.0

Use SNMP GET only, with a read-only community, from a private management network or VPN. Never send the SNMP community string in chat, GitHub, screenshots, or source code.

## Interpretation limits

The pure classifier in the OLT adapter:
- Enterprise `50224`: HSGQ enterprise family hint only; it does NOT certify G04R or firmware support.
- Enterprise `12170`: not accepted as confirmation for the experimental HSGQ driver.
- Other or malformed values: unknown.

Even after identity validation, the HSGQ-G04R adapter remains inventory-only. No ONU/PON/optical/alarm OIDs are enabled until the exact model + firmware MIB is verified. No SNMP SET, CLI configuration, reboot, registration, deletion, or disable operation is implemented.

## Next verification needed

Obtain the two numeric scalar GET results above and the official MIB/OID document for firmware `IGD_V1.0.18C_Rel`. Redact public IPs and all credentials before sharing. Avoid broad SNMP walks over vendor-private subtrees; community driver documentation warns that sensitive credential fields may be present.
