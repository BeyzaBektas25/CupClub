import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/branch.dart';
import '../models/branch_product.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../services/branch_storage_service.dart';
import '../services/cart_service.dart';
import 'branch_list_screen.dart';
import 'cart_screen.dart';
import 'login_screen.dart';
import 'loyalty_screen.dart';
import 'menu_screen.dart';
import 'profile_screen.dart';

class HomeScreen extends StatefulWidget {
  final Branch selectedBranch;

  const HomeScreen({super.key, required this.selectedBranch});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  late final CartService _cartService;
  late final Future<List<BranchProduct>> _productsFuture;
  late final Future<List<Map<String, dynamic>>> _campaignsFuture;

  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();

  Timer? _notificationTimer;

  String _userName = '';
  int _selectedTab = 0;

  bool _isCheckingNotifications = false;
  bool _hasInitializedDeliveryCheck = false;

  final Set<String> _knownDeliveredOrderIds = {};
  final List<Map<String, dynamic>> _notifications = [];

  int _unreadNotificationCount = 0;

  static const Color backgroundColor = Color(0xFFFCF5E9);
  static const Color pinkColor = Color(0xFFECCAB9);
  static const Color branchColor = Color(0xFFE3CDB7);
  static const Color campaignColor = Color(0xFFCDA074);
  static const Color brownColor = Color(0xFF5B3828);
  static const Color whiteColor = Color(0xFFFFFFFF);

  static const List<String> _popularProductNames = [
    'Brownie',
    'Strawberry Matcha Latte',
    'Pumpkin Spice Latte',
    'Çilekli Muzlu Waffle',
    'San Sebastian',
    'Çilekli Milkshake',
  ];

  @override
  void initState() {
    super.initState();

    WidgetsBinding.instance.addObserver(this);

    _cartService = CartService();
    _cartService.setBranch(widget.selectedBranch.id);

    _productsFuture = _apiService.getBranchProducts(widget.selectedBranch.id);
    _campaignsFuture = _apiService.getActiveCampaigns(widget.selectedBranch.id);

    _loadUserName();
    _startDeliveryMonitoring();
  }

  @override
  void dispose() {
    _notificationTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    _cartService.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkDeliveredOrders();
    }
  }

  // TESLİMAT BİLDİRİMLERİ

  void _startDeliveryMonitoring() {
    // İlk kontrol mevcut teslim edilmiş siparişleri tanır.
    // Böylece eski siparişler yeni bildirim olarak gösterilmez.
    _checkDeliveredOrders(isInitialCheck: true);

    // Uygulama açıkken sipariş durumlarını düzenli kontrol eder.
    _notificationTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => _checkDeliveredOrders(),
    );
  }

  Future<void> _checkDeliveredOrders({bool isInitialCheck = false}) async {
    if (_isCheckingNotifications || !mounted) return;

    _isCheckingNotifications = true;

    try {
      final orders = await _apiService.getMyOrders();

      if (!mounted) return;

      final deliveredOrders = orders.where((order) {
        final status = (order['status'] ?? '').toString().toLowerCase();

        return status == 'delivered' || status == 'completed';
      });

      final newNotifications = <Map<String, dynamic>>[];

      for (final order in deliveredOrders) {
        final orderId = order['id']?.toString();

        if (orderId == null || orderId.isEmpty) continue;

        if (isInitialCheck || !_hasInitializedDeliveryCheck) {
          _knownDeliveredOrderIds.add(orderId);
          continue;
        }

        if (_knownDeliveredOrderIds.add(orderId)) {
          newNotifications.add({
            'orderId': orderId,
            'message': 'Siparişiniz teslim edildi.',
            'createdAt': DateTime.now(),
          });
        }
      }

      if (!_hasInitializedDeliveryCheck) {
        _hasInitializedDeliveryCheck = true;
      }

      if (newNotifications.isNotEmpty && mounted) {
        setState(() {
          _notifications.insertAll(0, newNotifications);
          _unreadNotificationCount += newNotifications.length;
        });
      }
    } catch (e) {
      debugPrint('Teslimat bildirimleri kontrol edilemedi: $e');
    } finally {
      _isCheckingNotifications = false;
    }
  }

  void _openNotifications() {
    if (_notifications.isEmpty) {
      showDialog<void>(
        context: context,
        builder: (dialogContext) {
          return AlertDialog(
            backgroundColor: whiteColor,
            title: const Text(
              'Bildirimler',
              style: TextStyle(color: brownColor, fontWeight: FontWeight.bold),
            ),
            content: const Text(
              'Henüz yeni bir bildiriminiz bulunmuyor.',
              style: TextStyle(color: brownColor),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('Tamam', style: TextStyle(color: brownColor)),
              ),
            ],
          );
        },
      );
      return;
    }

    // Bildirimler açıldığı anda okunmuş kabul edilir.
    setState(() {
      _unreadNotificationCount = 0;
    });

    showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: whiteColor,
          title: const Text(
            'Bildirimler',
            style: TextStyle(color: brownColor, fontWeight: FontWeight.bold),
          ),
          content: SizedBox(
            width: double.maxFinite,
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: _notifications.length,
              separatorBuilder: (_, _) =>
                  const Divider(color: Color(0xFFECCAB9)),
              itemBuilder: (context, index) {
                final notification = _notifications[index];
                final orderId = notification['orderId'];

                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFECCAB9),
                    child: Icon(Icons.check_circle_outline, color: brownColor),
                  ),
                  title: const Text(
                    'Siparişiniz teslim edildi.',
                    style: TextStyle(
                      color: brownColor,
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                    ),
                  ),
                  subtitle: Text(
                    'Sipariş numarası: #$orderId',
                    style: const TextStyle(color: brownColor, fontSize: 12),
                  ),
                );
              },
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Tamam', style: TextStyle(color: brownColor)),
            ),
          ],
        );
      },
    );
  }

  Future<void> _loadUserName() async {
    try {
      final token = await _authService.getToken();
      if (token == null || token.isEmpty) return;

      final url = Uri.parse('${ApiConfig.baseUrl}/api/auth/me');

      final response = await http.get(
        url,
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) return;

      final data = Map<String, dynamic>.from(jsonDecode(response.body));

      final userData = data['user'];
      if (userData is! Map) return;

      final user = Map<String, dynamic>.from(userData);

      final firstName = (user['first_name'] ?? user['firstName'] ?? '')
          .toString();

      final lastName = (user['last_name'] ?? user['lastName'] ?? '').toString();

      final fullName = '$firstName $lastName'.trim();

      if (!mounted) return;

      setState(() {
        _userName = fullName.isNotEmpty
            ? (firstName.isNotEmpty ? firstName : fullName)
            : (user['name'] ?? '').toString();
      });
    } catch (e) {
      debugPrint('Kullanıcı bilgisi alınamadı: $e');
    }
  }

  Future<void> _logout() async {
    _notificationTimer?.cancel();

    await _authService.logout();
    await BranchStorageService().clearBranchId();

    if (!mounted) return;

    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  void _openHome() {
    setState(() => _selectedTab = 0);
  }

  void _openMenu() {
    setState(() => _selectedTab = 1);
  }

  void _openCart() {
    setState(() => _selectedTab = 2);
  }

  void _openProfile() {
    setState(() => _selectedTab = 3);
  }

  void _openFavorites() {
    setState(() => _selectedTab = 1);
  }

  void _openLoyalty() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => LoyaltyScreen(
          selectedBranch: widget.selectedBranch,
          cartService: _cartService,
        ),
      ),
    );
  }

  void _changeBranch() {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (_) => const BranchListScreen()),
    );
  }

  // ANA SAYFA ÜST ALANI

  Widget _buildHeader() {
    return ClipPath(
      clipper: WaveClipper(),
      child: Container(
        width: double.infinity,
        color: pinkColor,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        child: SafeArea(
          bottom: false,
          child: SizedBox(
            height: 105,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Transform.scale(
                  scale: 1.28,
                  child: Image.asset(
                    'assets/images/cupclub_logo1.png',
                    width: 78,
                    height: 78,
                    fit: BoxFit.contain,
                    errorBuilder: (context, error, stackTrace) {
                      return const Icon(
                        Icons.local_cafe_rounded,
                        size: 65,
                        color: brownColor,
                      );
                    },
                  ),
                ),
                const SizedBox(width: 12),
                const Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'CupClub',
                      style: TextStyle(
                        fontSize: 30,
                        fontWeight: FontWeight.bold,
                        color: brownColor,
                        letterSpacing: 0.4,
                      ),
                    ),
                    SizedBox(height: 3),
                    Text(
                      'kahvenin en tatlı hali',
                      style: TextStyle(
                        fontSize: 16,
                        color: brownColor,
                        letterSpacing: 0.2,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildGreeting() {
    return Row(
      children: [
        Expanded(
          child: Text(
            _userName.isNotEmpty ? 'Merhaba, $_userName 👋' : 'Merhaba 👋',
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: brownColor,
            ),
          ),
        ),
        Stack(
          clipBehavior: Clip.none,
          children: [
            IconButton(
              onPressed: _openNotifications,
              icon: const Icon(
                Icons.notifications_none_rounded,
                size: 28,
                color: brownColor,
              ),
              tooltip: 'Bildirimler',
            ),
            if (_unreadNotificationCount > 0)
              Positioned(
                right: 5,
                top: 3,
                child: Container(
                  constraints: const BoxConstraints(
                    minWidth: 19,
                    minHeight: 19,
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 5,
                    vertical: 2,
                  ),
                  decoration: const BoxDecoration(
                    color: Colors.red,
                    shape: BoxShape.circle,
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    _unreadNotificationCount > 99
                        ? '99+'
                        : '$_unreadNotificationCount',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildBranchCard() {
    return Material(
      color: branchColor,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        onTap: _changeBranch,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.all(17),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: backgroundColor.withValues(alpha: 0.7),
                  borderRadius: BorderRadius.circular(15),
                ),
                child: const Icon(
                  Icons.storefront_rounded,
                  color: brownColor,
                  size: 27,
                ),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Seçili şube',
                      style: TextStyle(fontSize: 12, color: brownColor),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      widget.selectedBranch.name,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: brownColor,
                      ),
                    ),
                    const SizedBox(height: 7),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          size: 15,
                          color: brownColor,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            widget.selectedBranch.address,
                            style: const TextStyle(
                              fontSize: 11,
                              color: brownColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        const Icon(
                          Icons.access_time_rounded,
                          size: 15,
                          color: brownColor,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            widget.selectedBranch.workingHours,
                            style: const TextStyle(
                              fontSize: 11,
                              color: brownColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 5),
              const Icon(
                Icons.arrow_forward_ios_rounded,
                color: brownColor,
                size: 20,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 19,
        fontWeight: FontWeight.bold,
        color: brownColor,
      ),
    );
  }

  // KAMPANYALAR

  bool _isBranchCampaign(Map<String, dynamic> campaign) {
    final branchId = campaign['branch_id'] ?? campaign['branchId'];

    return branchId != null &&
        branchId.toString() == widget.selectedBranch.id.toString();
  }

  List<Map<String, dynamic>> _sortCampaigns(
    List<Map<String, dynamic>> campaigns,
  ) {
    final sortedCampaigns = List<Map<String, dynamic>>.from(campaigns);

    sortedCampaigns.sort((a, b) {
      final aIsBranchCampaign = _isBranchCampaign(a);
      final bIsBranchCampaign = _isBranchCampaign(b);

      if (aIsBranchCampaign == bIsBranchCampaign) {
        return 0;
      }

      return aIsBranchCampaign ? -1 : 1;
    });

    return sortedCampaigns;
  }

  Widget _buildCampaigns() {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _campaignsFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const SizedBox(
            height: 220,
            child: Center(child: CircularProgressIndicator(color: brownColor)),
          );
        }

        if (snapshot.hasError) {
          return _campaignMessage('Kampanyalar şu anda yüklenemiyor.');
        }

        final campaigns = _sortCampaigns(snapshot.data ?? []);

        if (campaigns.isEmpty) {
          return _campaignMessage(
            'Bu şube için şu anda aktif kampanya bulunmuyor.',
          );
        }

        return Container(
          height: 230,
          width: double.infinity,
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: whiteColor,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [
              BoxShadow(
                color: brownColor.withValues(alpha: 0.07),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: campaigns.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (context, index) {
              final campaign = campaigns[index];

              final title = (campaign['title'] ?? 'CupClub fırsatı').toString();
              final description = (campaign['description'] ?? '').toString();
              final isBranchCampaign = _isBranchCampaign(campaign);

              return Container(
                width: 285,
                height: double.infinity,
                padding: const EdgeInsets.all(16),
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: campaignColor,
                  borderRadius: BorderRadius.circular(17),
                ),
                child: Stack(
                  children: [
                    Positioned(
                      top: -43,
                      right: -25,
                      child: Container(
                        width: 125,
                        height: 125,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: whiteColor.withValues(alpha: 0.12),
                        ),
                      ),
                    ),
                    Positioned(
                      bottom: -65,
                      right: 55,
                      child: Container(
                        width: 115,
                        height: 115,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: brownColor.withValues(alpha: 0.07),
                        ),
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 35,
                              height: 35,
                              decoration: BoxDecoration(
                                color: whiteColor.withValues(alpha: 0.22),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.local_offer_rounded,
                                color: whiteColor,
                                size: 19,
                              ),
                            ),
                            const SizedBox(width: 9),
                            Expanded(
                              child: Text(
                                isBranchCampaign
                                    ? 'ŞUBENE ÖZEL FIRSAT'
                                    : 'CUPCLUB FIRSATI',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: whiteColor,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.8,
                                ),
                              ),
                            ),
                            const Icon(
                              Icons.auto_awesome_rounded,
                              color: whiteColor,
                              size: 19,
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Expanded(
                          child: SingleChildScrollView(
                            physics: const BouncingScrollPhysics(),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  title,
                                  softWrap: true,
                                  style: const TextStyle(
                                    color: whiteColor,
                                    fontSize: 19,
                                    height: 1.2,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                if (description.trim().isNotEmpty) ...[
                                  const SizedBox(height: 8),
                                  Text(
                                    description,
                                    softWrap: true,
                                    style: TextStyle(
                                      color: whiteColor.withValues(alpha: 0.96),
                                      fontSize: 12,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            },
          ),
        );
      },
    );
  }

  Widget _campaignMessage(String message) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: whiteColor,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Text(
        message,
        style: const TextStyle(color: brownColor, fontSize: 13),
      ),
    );
  }

  // POPÜLER ÜRÜNLER

  String _normalizeProductName(String value) {
    return value
        .toLowerCase()
        .replaceAll('ı', 'i')
        .replaceAll('İ', 'i')
        .replaceAll('ş', 's')
        .replaceAll('ğ', 'g')
        .replaceAll('ü', 'u')
        .replaceAll('ö', 'o')
        .replaceAll('ç', 'c')
        .replaceAll(RegExp(r'[^a-z0-9 ]'), '')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
  }

  List<BranchProduct> _getPopularProducts(List<BranchProduct> branchProducts) {
    final availableProducts = branchProducts.where(
      (item) => item.product.isActive && item.isInStock,
    );

    final result = <BranchProduct>[];

    for (final popularName in _popularProductNames) {
      final normalizedTarget = _normalizeProductName(popularName);

      // Yalnızca tam ürün adı eşleşir.
      // Böylece "Brownie Kurabiye", "Brownie" ile karıştırılmaz.
      final match = availableProducts.cast<BranchProduct?>().firstWhere((item) {
        if (item == null) return false;

        final normalizedName = _normalizeProductName(item.product.name);

        return normalizedName == normalizedTarget;
      }, orElse: () => null);

      if (match != null) {
        result.add(match);
      }
    }

    return result;
  }

  // ÜRÜN GÖRSELLERİ

  String? _getPopularProductImagePath(BranchProduct item) {
    final normalizedName = _normalizeProductName(item.product.name);

    if (normalizedName == 'san sebastian') {
      return 'assets/products/tatlilar/sansebastian.jpeg';
    }

    const imagePaths = <String, String>{
      'brownie': 'assets/products/tatlilar/brownie.jpeg',
      'strawberry matcha latte':
          'assets/products/soguk-icecekler/strawberry_matcha_latte.jpeg',
      'pumpkin spice latte':
          'assets/products/sicak-icecekler/pumpkin_spice_latte.jpeg',
      'cilekli muzlu waffle':
          'assets/products/tatlilar/cilekli_muzlu_waffle.jpeg',
      'cilekli milkshake':
          'assets/products/soguk-icecekler/cilekli_milkshake.jpeg',
    };

    return imagePaths[normalizedName];
  }

  Widget _imagePlaceholder() {
    return Container(
      color: backgroundColor,
      alignment: Alignment.center,
      child: const Icon(Icons.local_cafe_rounded, size: 40, color: brownColor),
    );
  }

  Widget _buildProductImage(BranchProduct item) {
    final localImagePath = _getPopularProductImagePath(item);

    if (localImagePath != null) {
      return Image.asset(
        localImagePath,
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) {
          debugPrint('Ana sayfa ürün görseli bulunamadı: $localImagePath');
          return _buildNetworkProductImage(item.product.imageUrl);
        },
      );
    }

    return _buildNetworkProductImage(item.product.imageUrl);
  }

  Widget _buildNetworkProductImage(String? imageUrl) {
    if (imageUrl == null || imageUrl.trim().isEmpty) {
      return _imagePlaceholder();
    }

    final path = imageUrl.trim();

    if (path.startsWith('assets/')) {
      return Image.asset(
        path,
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) {
          return _imagePlaceholder();
        },
      );
    }

    final uri = Uri.tryParse(path);

    final imageAddress = uri != null && uri.hasScheme
        ? path
        : '${ApiConfig.baseUrl}/${path.replaceFirst(RegExp(r'^/+'), '')}';

    return Image.network(
      imageAddress,
      width: double.infinity,
      height: double.infinity,
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) {
        return _imagePlaceholder();
      },
    );
  }

  void _openProductCustomization(BranchProduct product) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return ProductCustomizationSheet(
          product: product,
          branchId: widget.selectedBranch.id,
          apiService: _apiService,
          cartService: _cartService,
        );
      },
    );
  }

  Widget _buildPopularProducts() {
    return FutureBuilder<List<BranchProduct>>(
      future: _productsFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const SizedBox(
            height: 215,
            child: Center(child: CircularProgressIndicator(color: brownColor)),
          );
        }

        if (snapshot.hasError) {
          return _campaignMessage('Ürünler şu anda yüklenemiyor.');
        }

        final products = _getPopularProducts(snapshot.data ?? []);

        if (products.isEmpty) {
          return _campaignMessage(
            'Popüler ürünler şu anda bu şubede bulunmuyor.',
          );
        }

        return SizedBox(
          height: 215,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: products.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (context, index) {
              final item = products[index];
              final product = item.product;

              return Material(
                color: whiteColor,
                borderRadius: BorderRadius.circular(17),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: () => _openProductCustomization(item),
                  child: SizedBox(
                    width: 155,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.fromLTRB(6, 6, 6, 0),
                            child: Container(
                              width: double.infinity,
                              decoration: BoxDecoration(
                                color: backgroundColor,
                                borderRadius: BorderRadius.circular(13),
                                border: Border.all(
                                  color: branchColor,
                                  width: 1,
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: _buildProductImage(item),
                            ),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(10, 8, 10, 9),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                product.name,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: brownColor,
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 5),
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${item.price.toStringAsFixed(2)} TL',
                                      style: const TextStyle(
                                        color: brownColor,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                  const Icon(
                                    Icons.add_circle_rounded,
                                    color: brownColor,
                                    size: 22,
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        );
      },
    );
  }

  Widget _buildHomeContent() {
    return Column(
      children: [
        _buildHeader(),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 25),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildGreeting(),
                const SizedBox(height: 10),
                _buildBranchCard(),
                const SizedBox(height: 22),
                _sectionTitle('Sana özel fırsatlar'),
                const SizedBox(height: 10),
                _buildCampaigns(),
                const SizedBox(height: 22),
                _sectionTitle('Popüler Ürünler'),
                const SizedBox(height: 10),
                _buildPopularProducts(),
              ],
            ),
          ),
        ),
      ],
    );
  }

  // SEKME İÇERİKLERİ

  Widget _buildSelectedPage() {
    switch (_selectedTab) {
      case 1:
        return MenuScreen(
          key: const ValueKey('menu-tab'),
          selectedBranch: widget.selectedBranch,
          cartService: _cartService,
          showBottomNavigation: false,
          onOpenHome: _openHome,
          onOpenCart: _openCart,
          onOpenProfile: _openProfile,
        );

      case 2:
        return CartScreen(
          key: const ValueKey('cart-tab'),
          cartService: _cartService,
          branchId: widget.selectedBranch.id,
        );

      case 3:
        return ProfileScreen(
          key: const ValueKey('profile-tab'),
          userName: _userName,
          onOpenLoyalty: _openLoyalty,
          onOpenFavorites: _openFavorites,
          onLogout: _logout,
        );

      case 0:
      default:
        return _buildHomeContent();
    }
  }

  // ALT NAVİGASYON

  Widget _buildBottomNavigation() {
    return Container(
      color: whiteColor,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            children: [
              Expanded(
                child: _navItem(Icons.home_rounded, 'Ana Sayfa', 0, _openHome),
              ),
              Expanded(
                child: _navItem(
                  Icons.restaurant_menu_rounded,
                  'Menü',
                  1,
                  _openMenu,
                ),
              ),
              Expanded(
                child: _navItem(
                  Icons.shopping_bag_outlined,
                  'Sepetim',
                  2,
                  _openCart,
                  showCartBadge: true,
                ),
              ),
              Expanded(
                child: _navItem(
                  Icons.person_outline_rounded,
                  'Profilim',
                  3,
                  _openProfile,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _navItem(
    IconData icon,
    String label,
    int index,
    VoidCallback onTap, {
    bool showCartBadge = false,
  }) {
    final selected = _selectedTab == index;

    Widget iconWidget = Icon(icon, color: brownColor, size: 23);

    if (showCartBadge) {
      iconWidget = ListenableBuilder(
        listenable: _cartService,
        builder: (context, child) {
          return Badge(
            isLabelVisible: _cartService.totalQuantity > 0,
            label: Text('${_cartService.totalQuantity}'),
            child: child,
          );
        },
        child: iconWidget,
      );
    }

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        margin: const EdgeInsets.symmetric(horizontal: 3),
        padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 3),
        decoration: BoxDecoration(
          color: selected ? branchColor : Colors.transparent,
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            iconWidget,
            const SizedBox(height: 4),
            Text(
              label,
              maxLines: 1,
              style: TextStyle(
                fontSize: 10,
                fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                color: brownColor,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      body: _buildSelectedPage(),
      bottomNavigationBar: _buildBottomNavigation(),
    );
  }
}

// ANA SAYFA DALGALI PEMBE ALAN

class WaveClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final width = size.width;
    final height = size.height;

    final path = Path()
      ..moveTo(0, 0)
      ..lineTo(width, 0)
      ..lineTo(width, height - 13);

    path
      ..cubicTo(
        width * 0.96,
        height - 13,
        width * 0.94,
        height - 3,
        width * 0.89,
        height - 3,
      )
      ..cubicTo(
        width * 0.84,
        height - 3,
        width * 0.82,
        height - 15,
        width * 0.77,
        height - 15,
      )
      ..cubicTo(
        width * 0.72,
        height - 15,
        width * 0.70,
        height - 4,
        width * 0.65,
        height - 4,
      )
      ..cubicTo(
        width * 0.60,
        height - 4,
        width * 0.58,
        height - 15,
        width * 0.53,
        height - 15,
      )
      ..cubicTo(
        width * 0.48,
        height - 15,
        width * 0.46,
        height - 4,
        width * 0.41,
        height - 4,
      )
      ..cubicTo(
        width * 0.36,
        height - 4,
        width * 0.34,
        height - 14,
        width * 0.29,
        height - 14,
      )
      ..cubicTo(
        width * 0.24,
        height - 14,
        width * 0.22,
        height - 3,
        width * 0.17,
        height - 3,
      )
      ..cubicTo(
        width * 0.12,
        height - 3,
        width * 0.10,
        height - 12,
        width * 0.05,
        height - 12,
      )
      ..lineTo(0, height - 12)
      ..close();

    return path;
  }

  @override
  bool shouldReclip(covariant WaveClipper oldClipper) => false;
}
