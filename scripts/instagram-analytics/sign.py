"""Ed25519 request signer for sending finished reports to the Thoughts Whatever website."""
import base64
import urllib.error
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def sign_bytes(secret_b64, body):
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    key = Ed25519PrivateKey.from_private_bytes(base64.b64decode(secret_b64))
    return base64.b64encode(key.sign(body)).decode()


def post(site_url, secret_b64, body):
    signature = sign_bytes(secret_b64, body)
    request = urllib.request.Request(
        site_url,
        body,
        {'Content-Type': 'application/json', 'X-Signature': signature},
    )
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=30) as response:
            return 200 <= response.status < 300
    except (urllib.error.URLError, OSError) as error:
        print('Website not updated:', getattr(error, 'code', type(error).__name__), flush=True)
        return False


def generate_keypair():
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat, PublicFormat
    priv = Ed25519PrivateKey.generate()
    priv_b64 = base64.b64encode(priv.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption())).decode()
    pub_b64 = base64.b64encode(priv.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)).decode()
    return priv_b64, pub_b64


if __name__ == '__main__':
    import sys
    if '--gen-key' in sys.argv:
        priv, pub = generate_keypair()
        print('PRIVATE (Oracle only):', priv)
        print('PUBLIC  (Website env):', pub)
