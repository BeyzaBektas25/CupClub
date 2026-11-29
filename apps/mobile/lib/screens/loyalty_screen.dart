import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../models/branch.dart';
import '../models/branch_product.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../services/cart_service.dart';

class LoyaltyScreen extends StatefulWidget {
  final Branch selectedBranch;
  final CartService cartService;

  const LoyaltyScreen({
    super.key,
    required this.selectedBranch,
    required this.cartService,
  });

  @override
  State<LoyaltyScreen> createState() => _LoyaltyScreenState();
}

class _Reward {
  final String rewardType;
  final String name;
  final int pointsCost;
  final List<String> productNames;

  const _Reward({
    required this.rewardType,
    required this.name,
    required this.pointsCost,
    required this.productNames,
  });
}

class _LoyaltyScreenState extends State<LoyaltyScreen> {
  static const Color cream = Color(0xFFFCF5E9);
  static const Color brown = Color(0xFF7A4A2F);
  static const Color beige = Color(0xFFE9CCB4);
  static const Color caramel = Color(0xFFD59E6C);

  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();

  bool _isLoading = true;
  bool _isGeneratingQr = false;

  int _totalPoints = 0;
  int _currentStamps = 0;

  List<BranchProduct> _branchProducts = [];

  String? _qrToken;
  DateTime? _qrExpiresAt;
  String? _errorMessage;

  String? _selectedQrRewardType;

  static const List<_Reward> _rewards = [
    _Reward(
      rewardType: 'TURKISH_COFFEE',
      name: 'Türk Kahvesi',
      pointsCost: 100,
      productNames: ['turk kahvesi', 'turk kahvesi sade'],
    ),
    _Reward(
      rewardType: 'FILTER_COFFEE',
      name: 'Filtre Kahve',
      pointsCost: 100,
      productNames: ['filtre kahve', 'filter coffee'],
    ),
    _Reward(
      rewardType: 'ESPRESSO',
      name: 'Espresso',
      pointsCost: 100,
      productNames: ['espresso'],
    ),
    _Reward(
      rewardType: 'ICED_AMERICANO',
      name: 'Iced Americano',
      pointsCost: 150,
      productNames: ['iced americano', 'buzlu americano'],
    ),
    _Reward(
      rewardType: 'APPLE_COOKIE',
      name: 'Elmalı Kurabiye',
      pointsCost: 150,
      productNames: ['elmali kurabiye', 'apple cookie'],
    ),
    _Reward(
      rewardType: 'BROWNIE',
      name: 'Brownie',
      pointsCost: 200,
      productNames: ['brownie'],
    ),
    _Reward(
      rewardType: 'CHERRY_BROWNIE',
      name: 'Vişneli Brownie',
      pointsCost: 200,
      productNames: ['visneli brownie', 'cherry brownie'],
    ),
    _Reward(
      rewardType: 'ICED_LATTE',
      name: 'Iced Latte',
      pointsCost: 200,
      productNames: ['iced latte', 'buzlu latte'],
    ),
    _Reward(
      rewardType: 'ICED_MOCHA',
      name: 'Iced Mocha',
      pointsCost: 200,
      productNames: ['iced mocha', 'buzlu mocha'],
    ),
  ];

  _Reward get _selectedQrReward {
    return _rewards.firstWhere(
      (reward) => reward.rewardType == _selectedQrRewardType,
      orElse: () => _rewards.first,
    );
  }

  @override
  void initState() {
    super.initState();
    _selectedQrRewardType = _rewards.first.rewardType;
    _loadData();
  }

  String _normalize(String value) {
    return value
        .toLowerCase()
        .replaceAll('ı', 'i')
        .replaceAll('ğ', 'g')
        .replaceAll('ü', 'u')
        .replaceAll('ş', 's')
        .replaceAll('ö', 'o')
        .replaceAll('ç', 'c')
        .replaceAll(RegExp(r'[^a-z0-9 ]'), '')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
  }

  Future<void> _loadData() async {
    try {
      final userId = await _authService.getCurrentUserId();

      final results = await Future.wait([
        _apiService.getLoyaltyAccount(userId),
        _apiService.getBranchProducts(widget.selectedBranch.id),
      ]);

      final loyaltyResult = results[0] as Map<String, dynamic>;
      final products = results[1] as List<BranchProduct>;

      final account = loyaltyResult['account'] as Map<String, dynamic>?;

      if (!mounted) return;

      setState(() {
        _totalPoints = int.tryParse('${account?['total_points'] ?? 0}') ?? 0;

        _currentStamps =
            int.tryParse('${account?['current_stamps'] ?? 0}') ?? 0;

        _branchProducts = products;
        _isLoading = false;
        _errorMessage = null;
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _errorMessage = 'Sadakat bilgileri yüklenemedi: $e';
        _isLoading = false;
      });
    }
  }

  BranchProduct? _findRewardProduct(_Reward reward) {
    for (final product in _branchProducts) {
      final productName = _normalize(product.product.name);

      if (reward.productNames.any((name) => _normalize(name) == productName)) {
        return product;
      }
    }

    return null;
  }

  String _getImagePath(BranchProduct item) {
    final productName = _normalize(item.product.name);

    const exceptions = <String, String>{
      'san sebastian': 'sansebastian',
      'san sebastian cheesecake': 'sansebastian',
      'cilekli muzlu waffle': 'cilekli_muzlu_waffle',
      'sicak cikolata': 'sicak_cikolata',
      'red velvet kek': 'redvelvet_kek',
      'limonlu ice tea': 'limonlu_icetea',
      'mangolu ice tea': 'mangolu_icetea',
      'seftalili ice tea': 'seftalili_icetea',
      'karisik meyve suyu': 'karisik_meyvesuyu',
      'tavuk gogsu': 'tavukgogsu',
    };

    final fileName =
        exceptions[productName] ?? productName.replaceAll(' ', '_');

    final categoryName = _normalize(item.product.category?.name ?? '');

    String folder;

    if (categoryName.contains('atistirmalik')) {
      folder = 'atistirmaliklar';
    } else if (categoryName.contains('tatli')) {
      folder = 'tatlilar';
    } else if (categoryName.contains('soguk')) {
      folder = 'soguk-icecekler';
    } else {
      folder = 'sicak-icecekler';
    }

    const jpgFiles = {
      'karisik_tost',
      'kasarli_tost',
      'sade_pogaca',
      'sucuklu_tost',
      'maden_suyu',
    };

    final extension = jpgFiles.contains(fileName) ? 'jpg' : 'jpeg';

    return 'assets/products/$folder/$fileName.$extension';
  }

  void _addRewardToCart(_Reward reward) {
    if (_totalPoints < reward.pointsCost) {
      _showMessage('Bu ödül için yeterli puanın bulunmuyor.');
      return;
    }

    final product = _findRewardProduct(reward);

    if (product == null) {
      _showMessage('Bu ödül ürünü seçili şubenin menüsünde bulunamadı.');
      return;
    }

    if (!product.isInStock) {
      _showMessage('Bu ürün şu anda stokta bulunmuyor.');
      return;
    }

    final result = widget.cartService.addRewardItem(
      product,
      pointsCost: reward.pointsCost,
    );

    switch (result) {
      case CartAddResult.added:
        _showMessage('${reward.name} ödülü sepetine eklendi.');
        break;
      case CartAddResult.outOfStock:
        _showMessage('Bu ürün şu anda stokta bulunmuyor.');
        break;
      case CartAddResult.differentBranch:
        _showMessage('Sepetinde farklı bir şubeye ait ürün bulunuyor.');
        break;
    }
  }

  void _onQrRewardChanged(String? rewardType) {
    if (rewardType == null) return;

    setState(() {
      _selectedQrRewardType = rewardType;
      _qrToken = null;
      _qrExpiresAt = null;
      _errorMessage = null;
    });
  }

  Future<void> _generateQr() async {
    final reward = _selectedQrReward;

    if (_totalPoints < reward.pointsCost) {
      _showMessage(
        '${reward.name} ödülü için ${reward.pointsCost} puan gerekiyor.',
      );
      return;
    }

    setState(() {
      _isGeneratingQr = true;
      _errorMessage = null;
      _qrToken = null;
      _qrExpiresAt = null;
    });

    try {
      final userId = await _authService.getCurrentUserId();

      // Backend endpoint'i rewardType parametresini zorunlu bekliyor.
      final result = await _apiService.generateRewardQr(
        userId,
        reward.rewardType,
      );

      final token =
          result['qr_code_token'] ?? result['qrToken'] ?? result['token'];

      if (token == null || token.toString().isEmpty) {
        throw Exception('QR kod bilgisi sunucudan alınamadı.');
      }

      if (!mounted) return;

      setState(() {
        _qrToken = token.toString();
        _qrExpiresAt = result['expires_at'] != null
            ? DateTime.tryParse(result['expires_at'].toString())
            : null;
        _isGeneratingQr = false;
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _isGeneratingQr = false;
      });

      _showMessage(_getFriendlyError(e));
    }
  }

  String _getFriendlyError(Object error) {
    final message = error.toString().replaceFirst('Exception: ', '');

    if (message.contains('yeterli puan') || message.contains('Yeterli puan')) {
      return 'Bu ödülü almak için yeterli puanın bulunmuyor.';
    }

    if (message.contains('Geçersiz ödül')) {
      return 'Seçilen ödül şu anda kullanılamıyor.';
    }

    if (message.contains('401') || message.contains('Unauthorized')) {
      return 'Oturumun sona ermiş. Lütfen tekrar giriş yap.';
    }

    return message;
  }

  void _showMessage(String message) {
    if (!mounted) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: brown,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  Widget _buildPointsCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: brown,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        children: [
          const Icon(Icons.stars_rounded, color: Colors.white, size: 38),
          const SizedBox(height: 8),
          const Text(
            'Toplam Puanım',
            style: TextStyle(color: Colors.white70, fontSize: 15),
          ),
          const SizedBox(height: 4),
          Text(
            '$_totalPoints',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 38,
              fontWeight: FontWeight.bold,
            ),
          ),
          const Text('puan', style: TextStyle(color: Colors.white70)),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.local_activity_outlined, color: Colors.white),
                const SizedBox(width: 9),
                Text(
                  'Damga kartım: $_currentStamps / 10',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRewardCard(_Reward reward) {
    final product = _findRewardProduct(reward);
    final hasEnoughPoints = _totalPoints >= reward.pointsCost;
    final isAvailable = product != null && product.isInStock;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(11),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: beige.withValues(alpha: 0.7)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(
              width: 76,
              height: 76,
              child: product == null
                  ? Container(
                      color: cream,
                      child: const Icon(
                        Icons.coffee_rounded,
                        color: brown,
                        size: 32,
                      ),
                    )
                  : Image.asset(
                      _getImagePath(product),
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) {
                        return Container(
                          color: cream,
                          child: const Icon(
                            Icons.coffee_rounded,
                            color: brown,
                            size: 32,
                          ),
                        );
                      },
                    ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  reward.name,
                  style: const TextStyle(
                    color: brown,
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.stars_rounded, size: 15, color: caramel),
                    const SizedBox(width: 4),
                    Text(
                      '${reward.pointsCost} puan',
                      style: const TextStyle(
                        color: brown,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                if (product != null &&
                    product.product.allergens != null &&
                    product.product.allergens!.trim().isNotEmpty) ...[
                  const SizedBox(height: 5),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        Icons.warning_amber_rounded,
                        size: 14,
                        color: Colors.deepOrange,
                      ),
                      const SizedBox(width: 3),
                      Expanded(
                        child: Text(
                          'Alerjen uyarısı: ${product.product.allergens}',
                          style: const TextStyle(
                            color: Colors.black54,
                            fontSize: 10,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ],
                if (product == null) ...[
                  const SizedBox(height: 4),
                  const Text(
                    'Ürün şube menüsünde bulunamadı.',
                    style: TextStyle(color: Colors.black54, fontSize: 10),
                  ),
                ] else if (!product.isInStock) ...[
                  const SizedBox(height: 4),
                  const Text(
                    'Stokta yok',
                    style: TextStyle(color: Colors.redAccent, fontSize: 11),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 7),
          SizedBox(
            width: 88,
            child: ElevatedButton(
              onPressed: isAvailable && hasEnoughPoints
                  ? () => _addRewardToCart(reward)
                  : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: brown,
                disabledBackgroundColor: beige,
                foregroundColor: Colors.white,
                disabledForegroundColor: brown.withValues(alpha: 0.65),
                padding: const EdgeInsets.symmetric(
                  horizontal: 5,
                  vertical: 10,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(11),
                ),
              ),
              child: Text(
                !hasEnoughPoints
                    ? 'Yetersiz\npuan'
                    : !isAvailable
                    ? 'Mevcut değil'
                    : 'Sepete ekle',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQrSection() {
    final selectedReward = _selectedQrReward;
    final hasEnoughPoints = _totalPoints >= selectedReward.pointsCost;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: beige),
      ),
      child: Column(
        children: [
          const Icon(Icons.qr_code_2_rounded, color: brown, size: 38),
          const SizedBox(height: 8),
          const Text(
            'QR Kod ile Ödülünü Al',
            style: TextStyle(
              color: brown,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Ödülünü seç, QR kodunu oluştur ve şubedeki görevliye göster.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.black54, fontSize: 13),
          ),
          const SizedBox(height: 18),
          DropdownButtonFormField<String>(
            initialValue: _selectedQrRewardType,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: 'Almak istediğin ödül',
              labelStyle: const TextStyle(color: brown),
              filled: true,
              fillColor: cream,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14,
                vertical: 12,
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(13),
                borderSide: const BorderSide(color: beige),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(13),
                borderSide: const BorderSide(color: brown, width: 1.5),
              ),
            ),
            items: _rewards.map((reward) {
              return DropdownMenuItem<String>(
                value: reward.rewardType,
                child: Text(
                  '${reward.name} - ${reward.pointsCost} puan',
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: brown, fontSize: 13),
                ),
              );
            }).toList(),
            onChanged: _isGeneratingQr ? null : _onQrRewardChanged,
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerLeft,
            child: Text(
              hasEnoughPoints
                  ? 'Mevcut puanın: $_totalPoints'
                  : 'Bu ödül için ${selectedReward.pointsCost} puan gerekiyor. Mevcut puanın: $_totalPoints',
              style: TextStyle(
                color: hasEnoughPoints ? brown : Colors.redAccent,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 18),
          if (_qrToken != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cream,
                borderRadius: BorderRadius.circular(16),
              ),
              child: QrImageView(
                data: _qrToken!,
                version: QrVersions.auto,
                size: 190,
                backgroundColor: cream,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              '${selectedReward.name} ödül QR kodun',
              style: const TextStyle(color: brown, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 5),
            const Text(
              'QR kodun tek kullanımlıktır.',
              style: TextStyle(color: brown, fontWeight: FontWeight.w600),
            ),
            if (_qrExpiresAt != null) ...[
              const SizedBox(height: 4),
              Text(
                'Son kullanma: ${_formatDate(_qrExpiresAt!)}',
                style: const TextStyle(color: Colors.black54, fontSize: 12),
              ),
            ],
            const SizedBox(height: 14),
          ],
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: _isGeneratingQr || !hasEnoughPoints
                  ? null
                  : _generateQr,
              icon: _isGeneratingQr
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.qr_code),
              label: Text(
                _isGeneratingQr
                    ? 'QR kod oluşturuluyor...'
                    : _qrToken == null
                    ? 'QR Kod Oluştur'
                    : 'Yeni QR Kod Oluştur',
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: brown,
                disabledBackgroundColor: beige,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(13),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime date) {
    final local = date.toLocal();

    String twoDigits(int value) => value.toString().padLeft(2, '0');

    return '${twoDigits(local.day)}.'
        '${twoDigits(local.month)}.'
        '${local.year} '
        '${twoDigits(local.hour)}:${twoDigits(local.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: cream,
      appBar: AppBar(
        title: const Text(
          'Sadakat Kulübüm',
          style: TextStyle(color: brown, fontWeight: FontWeight.bold),
        ),
        backgroundColor: cream,
        foregroundColor: brown,
        elevation: 0,
        centerTitle: true,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: brown))
          : _errorMessage != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.error_outline, color: brown, size: 40),
                    const SizedBox(height: 12),
                    Text(_errorMessage!, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: () {
                        setState(() {
                          _isLoading = true;
                          _errorMessage = null;
                        });
                        _loadData();
                      },
                      child: const Text('Tekrar dene'),
                    ),
                  ],
                ),
              ),
            )
          : RefreshIndicator(
              color: brown,
              onRefresh: _loadData,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
                children: [
                  _buildPointsCard(),
                  const SizedBox(height: 25),
                  const Text(
                    'Puanlarımla Ödüllerim',
                    style: TextStyle(
                      color: brown,
                      fontSize: 19,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 5),
                  const Text(
                    'Puanlarını kullanarak istediğin ödülü sepetine ekle.',
                    style: TextStyle(color: Colors.black54, fontSize: 13),
                  ),
                  const SizedBox(height: 14),
                  ..._rewards.map(_buildRewardCard),
                  const SizedBox(height: 17),
                  _buildQrSection(),
                ],
              ),
            ),
    );
  }
}
