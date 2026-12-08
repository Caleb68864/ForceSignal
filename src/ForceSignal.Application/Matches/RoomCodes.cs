using System.Security.Cryptography;

namespace ForceSignal.Application.Matches;

/// <summary>Creates and normalizes the spoken room codes used to open games.</summary>
public static class RoomCodes
{
    private static readonly string[] JoinCodeWords =
    [
        "BLUE", "COMET", "SEVEN", "IRON", "ORBIT", "NOVA", "VECTOR", "LANCE",
        "DRIFT", "EMBER", "AXIS", "BRAVO", "CINDER", "DELTA", "ECHO", "FLARE",
        "GAMMA", "HELIX", "INDIGO", "JUNO", "KILO", "LUMEN", "MERIDIAN", "NADIR",
        "OSPREY", "PULSAR", "QUASAR", "RAVEN", "SIGMA", "TALON", "UMBRA", "ZENITH",
        "ANCHOR", "BEACON", "CANYON", "COBALT", "CRIMSON", "DAGGER", "EAGLE", "FALCON",
        "GRANITE", "HARBOR", "JASPER", "KESTREL", "LOTUS", "MAGNET", "MARBLE", "MONSOON",
        "ONYX", "PHOENIX", "PIVOT", "RIVER", "RUBY", "SABLE", "SUMMIT", "TEMPO",
        "THUNDER", "TOPAZ", "VIOLET", "WALNUT", "WILLOW", "YONDER", "ZEBRA", "CASTLE",
    ];

    private const int JoinCodeWordSlots = 4;
    private static readonly char[] JoinCodeSeparators = [' ', '\t', '\n', '\r', '-', '_', '.', ',', '/', ':', ';'];

    /// <summary>Derives a stable four-word room code from a game's identifier.</summary>
    public static string FromId(Guid id)
    {
        var bytes = SHA256.HashData(id.ToByteArray());
        return string.Join("-", Enumerable.Range(0, JoinCodeWordSlots)
            .Select(slot => JoinCodeWords[bytes[slot * 4] % JoinCodeWords.Length]));
    }

    /// <summary>Mints a four-word code not reported as occupied by <paramref name="isTaken"/>.</summary>
    public static string Create(Func<string, bool> isTaken)
    {
        ArgumentNullException.ThrowIfNull(isTaken);
        for (var attempt = 0; attempt < 64; attempt++)
        {
            var code = string.Join("-", Enumerable.Range(0, JoinCodeWordSlots)
                .Select(_ => JoinCodeWords[RandomNumberGenerator.GetInt32(JoinCodeWords.Length)]));
            if (!isTaken(code)) return code;
        }
        for (var attempt = 0; attempt < 1024; attempt++)
        {
            var code = string.Join("-", Enumerable.Range(0, JoinCodeWordSlots)
                .Select(_ => JoinCodeWords[RandomNumberGenerator.GetInt32(JoinCodeWords.Length)]))
                + "-" + RandomNumberGenerator.GetInt32(100, 1000);
            if (!isTaken(code)) return code;
        }
        throw new InvalidOperationException("No room code could be allocated. Close some finished matches and try again.");
    }

    /// <summary>Folds case and accepted separators into the stored dash-separated form.</summary>
    public static string Normalize(string? code) =>
        string.Join('-', (code ?? string.Empty).ToUpperInvariant()
            .Split(JoinCodeSeparators, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
}
